const fs = require("node:fs");
const path = require("node:path");

const DB_FILE = process.env.HOSPITAL_DB_FILE ||
    path.join(__dirname, "../../backend/db.json");

module.exports = (req, res) => {
    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");
        return res.status(405).json({ erro: "Método não permitido." });
    }

    try {
        const data = fs.existsSync(DB_FILE)
            ? JSON.parse(fs.readFileSync(DB_FILE, "utf8"))
            : {};
        const pacientes = Array.isArray(data.pacientes) ? data.pacientes : [];
        const aguardandoTriagem = pacientes.filter(paciente =>
            paciente.status === "triagem" &&
            paciente.triado !== true &&
            paciente.triagemConcluida !== true
        );

        return res.status(200).json(aguardandoTriagem);
    } catch (erro) {
        console.error("Erro ao listar pacientes para triagem:", erro);
        return res.status(500).json({
            erro: "Erro interno ao carregar a fila de triagem."
        });
    }
};
