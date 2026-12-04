const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { after, before, test } = require("node:test");

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "hospital-flow-test-"));
const dbFile = path.join(tempDir, "db.json");
process.env.HOSPITAL_DB_FILE = dbFile;
fs.writeFileSync(dbFile, JSON.stringify({
    usuarios: [], pacientes: [], triagens: [], consultas: [],
    medicamentos: [], movimentacoes: []
}), "utf8");

const app = require("../api/server");
let server;
let baseUrl;

before(async () => {
    server = app.listen(0);
    await new Promise(resolve => server.once("listening", resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    if (server) {
        await new Promise((resolve, reject) =>
            server.close(error => error ? reject(error) : resolve()));
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
});

async function request(route, options = {}) {
    const response = await fetch(`${baseUrl}${route}`, {
        method: options.method || "GET",
        headers: options.body ? { "Content-Type": "application/json" } : {},
        body: options.body ? JSON.stringify(options.body) : undefined
    });
    return { status: response.status, data: await response.json() };
}

test("integra atendimento, fila de triagem, triagem e chamada na TV", async () => {
    const cadastrado = await request("/atendimento", {
        method: "POST",
        body: { nome: "Paciente de integração", cpf: "123", tipo: "Particular" }
    });
    assert.equal(cadastrado.status, 201);
    assert.equal(cadastrado.data.paciente.status, "triagem");

    const fila = await request("/pacientes/triagem");
    assert.equal(fila.status, 200);
    assert.equal(fila.data.length, 1);
    assert.equal(String(fila.data[0].id), String(cadastrado.data.paciente.id));

    const chamada = await request("/chamar-tv", {
        method: "POST",
        body: {
            pacienteId: cadastrado.data.paciente.id,
            nome: cadastrado.data.paciente.nome,
            sala: "Sala de Triagem"
        }
    });
    assert.equal(chamada.status, 200);
    assert.equal(chamada.data.chamadaTV.nome, "Paciente de integração");

    const tv = await request("/chamada-tv");
    assert.equal(tv.status, 200);
    assert.equal(tv.data.chamadaTV.id, chamada.data.chamadaTV.id);

    const salvaTriagem = await request("/triagem", {
        method: "POST",
        body: {
            pacienteId: cadastrado.data.paciente.id,
            nome: cadastrado.data.paciente.nome,
            sintoma: "dor_leve",
            temperatura: "37.2"
        }
    });
    assert.equal(salvaTriagem.status, 201);

    const filaDepois = await request("/pacientes/triagem");
    assert.equal(filaDepois.status, 200);
    assert.equal(filaDepois.data.length, 0);

    const banco = JSON.parse(fs.readFileSync(dbFile, "utf8"));
    assert.equal(banco.pacientes[0].status, "triado");
    assert.equal(banco.triagens[0].pacienteId, cadastrado.data.paciente.id);
});

test("valida chamada da TV e rejeita métodos inválidos na fila", async () => {
    const chamadaSemNome = await request("/chamar-tv", {
        method: "POST",
        body: { sala: "Sala de Triagem" }
    });
    assert.equal(chamadaSemNome.status, 400);

    const metodoInvalido = await request("/pacientes/triagem", { method: "POST" });
    assert.equal(metodoInvalido.status, 404);
});
