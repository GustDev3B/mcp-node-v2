#!/usr/bin/env node

const https = require("https");
const http = require("http");
const readline = require("readline");

process.stdin.setEncoding("utf8");
process.stdout.setEncoding("utf8");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  terminal: false
});

const POWERBI_API_URL = "http://localhost:5219/api/PowerBI/workspaces";

function send(obj) {
  const text = JSON.stringify(obj);
  console.error("[MCP →]", text);
  process.stdout.write(text + "\n");
}

function success(id, result) {
  return {
    jsonrpc: "2.0",
    id,
    result
  };
}

function error(id, code, message) {
  return {
    jsonrpc: "2.0",
    id,
    error: {
      code,
      message
    }
  };
}

// ==============================
// LOOP PRINCIPAL
// ==============================
rl.on("line", async (line) => {
  if (!line || !line.trim()) return;

  console.error("[MCP ←]", line);

  let msg;

  try {
    msg = JSON.parse(line);
  } catch {
    return send(error(null, -32700, "Parse error"));
  }

  const { id, method } = msg;

  // 🔕 notification (sin id)
  if (id === undefined || id === null) {
    console.error("[MCP] Notification:", method);
    return;
  }

  try {
    switch (method) {

      // ==============================
      // INITIALIZE
      // ==============================
      case "initialize":
        return send(success(id, {
          protocolVersion: "2024-11-05",
          capabilities: {
            tools: {}
          },
          serverInfo: {
            name: "Node MCP Server",
            version: "1.0.0"
          }
        }));

      // ==============================
      // LIST TOOLS
      // ==============================
      case "tools/list":
        return send(success(id, {
          tools: [
            {
              name: "saludar",
              description: "Saluda a una persona",
              inputSchema: {
                type: "object",
                properties: {
                  nombre: { type: "string" }
                },
                required: ["nombre"]
              }
            },
            {
              name: "calculadora",
              description: "Operaciones matemáticas básicas (+, -, *, /)",
              inputSchema: {
                type: "object",
                properties: {
                  a: { type: "number" },
                  b: { type: "number" },
                  operacion: { type: "string" }
                },
                required: ["a", "b", "operacion"]
              }
            },
            {
              name: "traducir_es_en",
              description: "Traducción simple español → inglés",
              inputSchema: {
                type: "object",
                properties: {
                  texto: { type: "string" }
                },
                required: ["texto"]
              }
            },
            {
              name: "estadisticas_texto",
              description: "Estadísticas de texto",
              inputSchema: {
                type: "object",
                properties: {
                  texto: { type: "string" }
                },
                required: ["texto"]
              }
            },
            {
              name: "reverso",
              description: "Invierte el orden de los caracteres de un texto",
              inputSchema: {
                type: "object",
                properties: {
                  texto: { type: "string" }
                },
                required: ["texto"]
              }
            },
            {
              name: "listar_workspaces",
              description: "Lista los workspaces de Power BI",
              inputSchema: {
                type: "object",
                properties: {}
              }
            },
            {
              name: "listar_datasets",
              description: "Lista los datasets de un workspace de Power BI",
              inputSchema: {
                type: "object",
                properties: {
                  workspaceId: { type: "string", description: "ID del workspace" }
                },
                required: ["workspaceId"]
              }
            }
          ]
        }));

      // ==============================
      // CALL TOOL
      // ==============================
      case "tools/call":
        return await handleToolCall(msg, id);

      default:
        return send(error(id, -32601, `Method not found: ${method}`));
    }

  } catch (err) {
    return send(error(id, -32603, err.message));
  }
});

// ==============================
// TOOL HANDLER
// ==============================
async function handleToolCall(msg, id) {
  const params = msg.params || {};
  const name = params.name;
  const args = params.arguments || {};

  // --------------------------
  // SALUDAR
  // --------------------------
  if (name === "saludar") {
    const nombre = args.nombre || "desconocido";

    return send(success(id, {
      content: [
        {
          type: "text",
          text: `👋 Hola ${nombre}, te saluda MCP Node!`
        }
      ]
    }));
  }

  // --------------------------
  // CALCULADORA
  // --------------------------
  if (name === "calculadora") {
    const a = Number(args.a);
    const b = Number(args.b);
    const op = args.operacion;

    let resultado;

    switch (op) {
      case "+":
        resultado = a + b;
        break;
      case "-":
        resultado = a - b;
        break;
      case "*":
        resultado = a * b;
        break;
      case "/":
        if (b === 0) {
          return send(success(id, {
            content: [
              {
                type: "text",
                text: "⚠️ División por cero no permitida"
              }
            ]
          }));
        }
        resultado = a / b;
        break;
      default:
        throw new Error("Operación no válida");
    }

    return send(success(id, {
      content: [
        {
          type: "text",
          text: `🧮 Resultado: ${a} ${op} ${b} = ${resultado}`
        }
      ]
    }));
  }

  // --------------------------
  // TRADUCCIÓN SIMPLE
  // --------------------------
  if (name === "traducir_es_en") {
    const texto = (args.texto || "").toLowerCase();

    const dict = {
      hola: "hello",
      mundo: "world",
      como: "how",
      estas: "are you",
      bien: "good",
      gracias: "thanks"
    };

    const traducido = texto
      .split(" ")
      .map(w => dict[w] || w)
      .join(" ");

    return send(success(id, {
      content: [
        {
          type: "text",
          text: `🌐 Traducción:\n${traducido}`
        }
      ]
    }));
  }

  // --------------------------
  // ESTADÍSTICAS
  // --------------------------
  if (name === "estadisticas_texto") {
    const texto = args.texto || "";

    const palabras = texto.split(/\s+/).filter(Boolean);
    const chars = texto.length;
    const frases = texto.split(".").filter(Boolean).length;

    const top = Object.entries(
      palabras.reduce((acc, w) => {
        const key = w.toLowerCase();
        acc[key] = (acc[key] || 0) + 1;
        return acc;
      }, {})
    )
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([k, v]) => `${k} (${v})`);

    return send(success(id, {
      content: [
        {
          type: "text",
          text: `📊 ESTADÍSTICAS

🔤 Palabras: ${palabras.length}
📏 Caracteres: ${chars}
📄 Frases: ${frases}
🔥 Top palabras: ${top.join(", ")}`
        }
      ]
    }));
  }

  // --------------------------
// REVERSO
      // --------------------------
      if (name === "reverso") {
        const texto = args.texto || "";

        return send(success(id, {
          content: [
            {
              type: "text",
              text: `🔄 Original: ${texto}\n🔃 Invertido: ${texto.split("").reverse().join("")}`
            }
          ]
        }));
      }

      // --------------------------
      // LISTAR WORKSPACES
      // --------------------------
      if (name === "listar_workspaces") {
        return await listarWorkspaces(id);
      }

      // --------------------------
      // LISTAR DATASETS
      // --------------------------
      if (name === "listar_datasets") {
        const workspaceId = args.workspaceId;
        if (!workspaceId) {
          return send(error(id, -32602, "Parámetro 'workspaceId' requerido"));
        }
        return await listarDatasets(id, workspaceId);
      }

      // --------------------------
      // TOOL NO EXISTE
      // --------------------------
      return send(error(id, -32602, `Tool '${name}' not found`));
}

async function listarWorkspaces(id) {
  return new Promise((resolve) => {
    const url = new URL(POWERBI_API_URL);

    const options = {
      hostname: url.hostname,
      port: url.port || (url.protocol === "http:" ? 80 : 443),
      path: url.pathname,
      method: "GET",
      headers: {
        "Accept": "application/json"
      }
    };

    const client = url.protocol === "https:" ? https : http;
    const req = client.request(options, (res) => {
      let data = "";

      res.on("data", (chunk) => {
        data += chunk;
      });

      res.on("end", () => {
        if (res.statusCode !== 200) {
          resolve(send(success(id, {
            content: [
              {
                type: "text",
                text: `❌ Error HTTP ${res.statusCode}: ${data}`
              }
            ]
          })));
          return;
        }

        try {
          const workspaces = JSON.parse(data);
          if (!Array.isArray(workspaces)) {
            resolve(send(success(id, {
              content: [
                {
                  type: "text",
                  text: `❌ Formato inesperado: ${data.substring(0, 200)}`
                }
              ]
            })));
            return;
          }

          const lista = workspaces.map(ws =>
            `• ${ws.name || "Sin nombre"} (${ws.id})`
          ).join("\n");

          resolve(send(success(id, {
            content: [
              {
                type: "text",
                text: `📊 WORKSPACES (${workspaces.length})\n\n${lista}`
              }
            ]
          })));
        } catch (e) {
          resolve(send(success(id, {
            content: [
              {
                type: "text",
                text: `❌ Error parseando respuesta: ${e.message}`
              }
            ]
          })));
        }
      });
    });

    req.on("error", (e) => {
      resolve(send(success(id, {
        content: [
          {
            type: "text",
            text: `❌ Error de conexión: ${e.message}`
          }
        ]
      })));
    });

    req.end();
  });
}

async function listarDatasets(id, workspaceId) {
  return new Promise((resolve) => {
    const url = new URL(`${POWERBI_API_URL}/${workspaceId}/datasets`);

    const options = {
      hostname: url.hostname,
      port: url.port || (url.protocol === "http:" ? 80 : 443),
      path: url.pathname,
      method: "GET",
      headers: {
        "Accept": "application/json"
      }
    };

    const client = url.protocol === "https:" ? https : http;
    const req = client.request(options, (res) => {
      let data = "";

      res.on("data", (chunk) => {
        data += chunk;
      });

      res.on("end", () => {
        if (res.statusCode !== 200) {
          resolve(send(success(id, {
            content: [
              {
                type: "text",
                text: `❌ Error HTTP ${res.statusCode}: ${data}`
              }
            ]
          })));
          return;
        }

        try {
          const datasets = JSON.parse(data);
          if (!Array.isArray(datasets)) {
            resolve(send(success(id, {
              content: [
                {
                  type: "text",
                  text: `❌ Formato inesperado: ${data.substring(0, 200)}`
                }
              ]
            })));
            return;
          }

          const lista = datasets.map(ds =>
            `• ${ds.name || "Sin nombre"} (${ds.id})`
          ).join("\n");

          resolve(send(success(id, {
            content: [
              {
                type: "text",
                text: `📊 DATASETS (${datasets.length}) en workspace ${workspaceId}\n\n${lista}`
              }
            ]
          })));
        } catch (e) {
          resolve(send(success(id, {
            content: [
              {
                type: "text",
                text: `❌ Error parseando respuesta: ${e.message}`
              }
            ]
          })));
        }
      });
    });

    req.on("error", (e) => {
      resolve(send(success(id, {
        content: [
          {
            type: "text",
            text: `❌ Error de conexión: ${e.message}`
          }
        ]
      })));
    });

    req.end();
  });
}