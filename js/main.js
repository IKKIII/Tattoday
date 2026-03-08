import { initFeed } from './feed.js';
import { initArtistas } from './artistas.js';
import { initEstilos } from './estilos.js';
import { initComentariosUI } from './comentarios.js';

document.addEventListener('DOMContentLoaded', async () => {
    // 1. Control de Sesión
    const s = await TattooDay.refreshSession();
    if (!s.autenticado) {
        window.location.href = 'login.html';
        return;
    }
    
    // Solo clientes pueden ver esta página
    if (s.rol !== 'cliente') {
        window.location.href = 'mi-perfil-artista.html';
        return;
    }

    document.getElementById('nombre-usuario').textContent = s.nombre || 'Usuario';

    // 2. Eventos del Menú de Cuenta
    const btnPerfil = document.getElementById('btn-ir-perfil');
    const btnInicio = document.getElementById('btn-ir-inicio');
    const btnCerrar = document.getElementById('btn-cerrar-sesion');
    
    if (btnPerfil) {
        btnPerfil.addEventListener('click', async () => {
            await TattooDay.refreshSession();
            const session = TattooDay.getSession();
            if (session.rol === 'artista') {
                window.location.href = 'mi-perfil-artista.html';
            } else {
                window.location.href = 'mi-perfil-usuario.html';
            }
        });
    }

    if (btnInicio) {
        btnInicio.addEventListener('click', () => {
            window.location.href = 'index.html';
        });
    }

    if (btnCerrar) {
        btnCerrar.addEventListener('click', async () => {
            await TattooDay.logout();
        });
    }

    // Dropdown Hover
    const menuCuentaBtn = document.querySelector('.btn-cuenta');
    const dropdown = document.getElementById('menuCuenta');
    if (menuCuentaBtn && dropdown) {
        menuCuentaBtn.addEventListener('mouseenter', () => dropdown.classList.add('show'));
        dropdown.addEventListener('mouseleave', () => dropdown.classList.remove('show'));
    }

    // 3. Navegación de Tabs Principales
    const tabs = document.querySelectorAll('.nav-tab');
    const sections = document.querySelectorAll('.section-content');

    function activarTab(tabId) {
        tabs.forEach(t => t.classList.remove('active'));
        document.querySelector(`[data-tab="${tabId}"]`).classList.add('active');
        
        sections.forEach(s => s.classList.remove('active'));
        document.getElementById(`tab-${tabId}`).classList.add('active');
    }

    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const tabId = tab.getAttribute('data-tab');
            activarTab(tabId);
        });
    });

    // 4. Inicializar Sub-módulos
    initFeed();
    initArtistas();
    initEstilos();
    initComentariosUI();
});