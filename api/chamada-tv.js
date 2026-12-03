const fs = require("node:fs");
const path = require("node:path");

const DB_FILE = process.env.HOSPITAL_DB_FILE ||
    path.join(__dirname, "../backend/db.json");

function lerBanco() {
    if (!fs.existsSync(DB_FILE)) return {};
    return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
}

function gravarBanco(dados) {
    fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
    const arquivoTemporario = `${DB_FILE}.tmp`;
    fs.writeFileSync(arquivoTemporario, JSON.stringify(dados, null, 2), "utf8");
    fs.renameSync(arquivoTemporario, DB_FILE);
}

module.exports = (req, res) => {
    try {
        const banco = lerBanco();

        if (req.method === "GET") {
            return res.status(200).json({ chamadaTV: banco.chamadaTV || null });
        }

        if (req.method !== "POST") {
            res.setHeader("Allow", "GET, POST");
            return res.status(405).json({ erro: "Método não permitido." });
        }

        const nome = typeof req.body?.nome === "string"
            ? req.body.nome.trim()
            : "";
        const sala = typeof req.body?.sala === "string" && req.body.sala.trim()
            ? req.body.sala.trim()
            : "Sala de Triagem";

        if (!nome) {
            return res.status(400).json({ erro: "Informe o nome do paciente." });
        }

        banco.chamadaTV = {
            id: Date.now(),
            nome,
            sala,
            data: new Date().toISOString()
        };
        gravarBanco(banco);

        return res.status(200).json({
            sucesso: true,
            mensagem: "Paciente chamado na TV.",
            chamadaTV: banco.chamadaTV
        });
    } catch (erro) {
        console.error("Erro ao atualizar chamada da TV:", erro);
        return res.status(500).json({ erro: "Não foi possível atualizar a chamada da TV." });
    }
};
