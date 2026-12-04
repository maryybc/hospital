const express = require("express");
const fs = require("node:fs");
const path = require("node:path");
const cors = require("cors");
const api = require("./index");

const app = express();
const DB_FILE = process.env.HOSPITAL_DB_FILE ||
    path.join(__dirname, "../backend/db.json");

app.use(cors({ origin: process.env.APP_ORIGIN || false }));
app.use(express.json({ limit: "1mb" }));

function readDB() {
    if (!fs.existsSync(DB_FILE)) return {};
    return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
}

function writeDB(data) {
    fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
    const temporaryFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(temporaryFile, JSON.stringify(data, null, 2), "utf8");
    fs.renameSync(temporaryFile, DB_FILE);
}

function enviarErro(res, erro) {
    console.error("Erro no fluxo de pacientes:", erro);
    return res.status(500).json({ erro: "Erro interno ao processar a solicitação." });
}

// A triagem consulta este endpoint para listar os pacientes cadastrados no atendimento.
app.get("/pacientes/triagem", (req, res) => {
    try {
        const pacientes = readDB().pacientes;
        const fila = (Array.isArray(pacientes) ? pacientes : []).filter(paciente =>
            paciente.status === "triagem" &&
            paciente.triado !== true &&
            paciente.triagemConcluida !== true
        );
        return res.set("Cache-Control", "no-store").json(fila);
    } catch (erro) {
        return enviarErro(res, erro);
    }
});

// O painel de triagem publica uma chamada e a TV consulta a chamada atual.
app.get("/chamada-tv", (req, res) => {
    try {
        return res.set("Cache-Control", "no-store")
            .json({ chamadaTV: readDB().chamadaTV || null });
    } catch (erro) {
        return enviarErro(res, erro);
    }
});

function publicarChamada(req, res) {
    try {
        const nome = typeof req.body?.nome === "string" ? req.body.nome.trim() : "";
        const sala = typeof req.body?.sala === "string" && req.body.sala.trim()
            ? req.body.sala.trim()
            : "Sala de Triagem";

        if (!nome) {
            return res.status(400).json({ erro: "Informe o nome do paciente." });
        }

        const banco = readDB();
        banco.chamadaTV = {
            id: Date.now(),
            pacienteId: req.body?.pacienteId ?? null,
            nome,
            sala,
            data: new Date().toISOString()
        };
        writeDB(banco);

        return res.json({
            sucesso: true,
            mensagem: "Paciente chamado na TV.",
            chamadaTV: banco.chamadaTV
        });
    } catch (erro) {
        return enviarErro(res, erro);
    }
}

// /chamar-tv é o caminho usado pela interface; /chamada-tv também aceita POST
// para manter compatibilidade com clientes que usam a rota de leitura.
app.post(["/chamar-tv", "/chamada-tv"], publicarChamada);

// Mantém todos os demais endpoints existentes (login, atendimento, triagem,
// médico, estoque e arquivos estáticos) no mesmo servidor e banco de dados.
app.use(api);

if (require.main === module) {
    const port = process.env.PORT || 3000;
    app.listen(port, () => {
        console.log(`Sistema hospitalar disponível em http://localhost:${port}`);
    });
}

module.exports = app;
