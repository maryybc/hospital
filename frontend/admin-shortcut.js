
(() => {
    window.addEventListener("keydown", event => {

        const teclaA =
            event.code === "KeyA" ||
            String(event.key || "").toLowerCase() === "a";

        if (
            !event.ctrlKey ||
            !event.altKey ||
            !teclaA ||
            event.repeat
        ) {
            return;
        }

        event.preventDefault();

        // Verifica a sessão do usuário
        const token = sessionStorage.getItem("hospitalar_token");

        let usuario = {};

        try {
            usuario = JSON.parse(
                sessionStorage.getItem("hospitalar_user") || "{}"
            );
        } catch (erro) {
            console.error("Erro ao verificar usuário:", erro);
        }

        // Permite somente administrador e almoxarifado
        if (
            !token ||
            !["admin", "almoxarifado"].includes(usuario.tipo)
        ) {
            console.warn("Acesso não autorizado ao almoxarifado.");
            return;
        }

        // Abre diretamente o almoxarifado
        if (
            !window.location.pathname.toLowerCase()
                .endsWith("/almoxarifado.html")
        ) {
            window.location.assign(
                new URL("almoxarifado.html", document.baseURI).href
            );
        }
    }, true);

    // Na triagem, selecionar um paciente também o chama na tela da TV.
    if (window.location.pathname.toLowerCase().endsWith("/triagem.html")) {
        const selecionarOriginal = window.selecionarPaciente;

        if (typeof selecionarOriginal === "function") {
            window.selecionarPaciente = paciente => {
                selecionarOriginal(paciente);
                const botaoTemporario = { disabled: false, textContent: "" };
                void window.chamarNaTV(paciente, botaoTemporario);
            };
        }

        // Mantém a fila atualizada mesmo se a página de triagem já estiver aberta.
        if (typeof window.carregarPacientes === "function") {
            window.setInterval(window.carregarPacientes, 5000);
        }
    }
})();
