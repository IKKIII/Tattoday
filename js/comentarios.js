// js/comentarios.js

// Variables globales para el estado de los modales
let accionActualFeed = null;
let parametrosAccionFeed = null;
let comentarioEnEdicionFeed = null;

// Exportamos funciones al objeto window para que feed.js pueda verlas
window.toggleComentariosExternally = function(idPost, event) {
    if(event) {
        event.preventDefault();
        event.stopPropagation();
    }
    const seccion = document.getElementById(`comentarios-${idPost}`);
    if (seccion.style.display === 'none') {
        seccion.style.display = 'block';
        cargarComentarios(idPost);
    } else {
        seccion.style.display = 'none';
    }
};

window.enviarComentarioExternally = async function(idPost, event) {
    if(event) event.preventDefault();
    const input = document.querySelector(`#comentarios-${idPost} .comentario-input`);
    const contenido = input.value.trim();

    if (!contenido) {
        TattooDay.notify('Escribe un comentario', { type: 'error' });
        return;
    }

    try {
        const res = await TattooDay.apiFetch('comentarios.php', {
            method: 'POST',
            body: JSON.stringify({ id_post: idPost, contenido })
        });

        if (res.ok && res.data && (res.data.id_comentario || res.data.id)) {
            input.value = '';
            await cargarComentarios(idPost);
            TattooDay.notify('Comentario publicado', { type: 'success' });
        } else {
            const errorMsg = res.data?.error || 'Error al publicar comentario';
            TattooDay.notify(errorMsg, { type: 'error' });
        }
    } catch (e) {
        TattooDay.notify('Error: ' + e.message, { type: 'error' });
    }
};

async function cargarComentarios(idPost) {
    try {
        const res = await TattooDay.apiFetch(`comentarios.php?post=${idPost}`);
        const comentarios = res.data || [];
        const lista = document.querySelector(`#comentarios-${idPost} .comentarios-lista`);
        const sesion = await TattooDay.refreshSession();
        
        if (comentarios && comentarios.length > 0) {
            lista.innerHTML = comentarios.map(c => `
                <div style="background: rgba(0,0,0,0.2); padding: 10px; border-radius: 4px; margin-bottom: 10px; position: relative;">
                    <div style="display: flex; align-items: flex-start; gap: 8px; margin-bottom: 5px; justify-content: space-between;">
                        <div style="display: flex; align-items: center; gap: 8px; flex: 1;">
                            <img src="${c.foto_perfil || 'img/perfiles/default.png'}" style="width: 30px; height: 30px; border-radius: 50%; object-fit: cover;">
                            <strong style="font-size: 0.9rem;">${c.nombre}</strong>
                        </div>
                        ${sesion.id === c.id_usuario ? `
                            <div style="position: relative;">
                                <button class="btn-menu-comentario" data-id="${c.id_comentario}" style="background: none; border: none; color: #aaa; cursor: pointer; font-size: 1.2rem; padding: 0; margin: 0;">⋯</button>
                                <div id="menu-com-feed-${c.id_comentario}" class="menu-comentario-dropdown" style="display: none; position: absolute; top: 25px; right: 0; background: rgba(0,0,0,0.9); border: 1px solid rgba(255,255,255,0.2); border-radius: 4px; min-width: 120px; z-index: 100; box-shadow: 0 2px 8px rgba(0,0,0,0.5);">
                                    <button class="btn-editar-com" data-id="${c.id_comentario}" data-contenido="${c.contenido.replace(/'/g, "\\'")}" data-post="${idPost}" style="display: block; width: 100%; text-align: left; padding: 10px 12px; background: none; border: none; color: #fff; cursor: pointer; font-size: 0.9rem; border-bottom: 1px solid rgba(255,255,255,0.1);">✏️ Editar</button>
                                    <button class="btn-borrar-com" data-id="${c.id_comentario}" data-post="${idPost}" style="display: block; width: 100%; text-align: left; padding: 10px 12px; background: none; border: none; color: #ff6b9d; cursor: pointer; font-size: 0.9rem;">🗑️ Eliminar</button>
                                </div>
                            </div>
                        ` : ''}
                    </div>
                    <p style="margin: 0; font-size: 0.85rem; color: #ddd; word-wrap: break-word;">${c.contenido}</p>
                    <small style="color: #aaa; font-size: 0.75rem;">${new Date(c.fecha).toLocaleDateString('es-ES')}</small>
                </div>
            `).join('');
            
            // Agregar eventos a los botones generados dinámicamente
            attachCommentEvents(idPost);

        } else {
            lista.innerHTML = '<p style="color: #aaa; text-align: center; font-size: 0.9rem;">Sin comentarios aún</p>';
        }
    } catch (e) {
        console.error('Error cargando comentarios:', e);
    }
}

function attachCommentEvents(idPost) {
    // Menú de puntos
    document.querySelectorAll(`#comentarios-${idPost} .btn-menu-comentario`).forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const id = btn.getAttribute('data-id');
            const menu = document.getElementById(`menu-com-feed-${id}`);
            // Cerrar otros
            document.querySelectorAll('.menu-comentario-dropdown').forEach(m => {
                if(m.id !== `menu-com-feed-${id}`) m.style.display = 'none';
            });
            menu.style.display = menu.style.display === 'none' ? 'block' : 'none';
        });
    });

    // Botón Editar
    document.querySelectorAll(`#comentarios-${idPost} .btn-editar-com`).forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const idComentario = btn.getAttribute('data-id');
            const contenido = btn.getAttribute('data-contenido');
            mostrarModalEditarFeed(idComentario, contenido, idPost);
        });
    });

    // Botón Borrar
    document.querySelectorAll(`#comentarios-${idPost} .btn-borrar-com`).forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const idComentario = btn.getAttribute('data-id');
            mostrarModalFeed('🗑️ Eliminar comentario', '¿Estás seguro de que deseas eliminar este comentario? Esta acción no se puede deshacer.', 'ejecutarEliminacionComentarioFeed', [idComentario, idPost]);
        });
    });
}

// === Lógica de Modales (Confirmación) ===
function mostrarModalFeed(titulo, mensaje, accion, parametros) {
    accionActualFeed = accion;
    parametrosAccionFeed = parametros;
    document.getElementById('modal-titulo-feed').textContent = titulo;
    document.getElementById('modal-mensaje-feed').textContent = mensaje;
    document.getElementById('modal-confirmacion-feed').classList.add('active');
}

function cerrarModalFeed() {
    document.getElementById('modal-confirmacion-feed').classList.remove('active');
    accionActualFeed = null;
    parametrosAccionFeed = null;
}

function confirmarAccionFeed() {
    if (accionActualFeed && typeof window[accionActualFeed] === 'function') {
        window[accionActualFeed](...(parametrosAccionFeed || []));
    }
    cerrarModalFeed();
}

// === Lógica de Modales (Edición) ===
function mostrarModalEditarFeed(idComentario, contenidoActual, idPost) {
    comentarioEnEdicionFeed = { idComentario, idPost };
    const textarea = document.getElementById('textarea-editar-comentario-feed');
    textarea.value = contenidoActual;
    document.getElementById('contador-caracteres-feed').textContent = contenidoActual.length;
    document.getElementById('modal-editar-comentario-feed').classList.add('active');
    textarea.focus();
}

function cerrarModalEditarFeed() {
    document.getElementById('modal-editar-comentario-feed').classList.remove('active');
    comentarioEnEdicionFeed = null;
}

function guardarEdicionComentarioFeed() {
    const textarea = document.getElementById('textarea-editar-comentario-feed');
    const contenido = textarea.value.trim();
    
    if (!contenido) {
        TattooDay.notify('El comentario no puede estar vacío', { type: 'error' });
        return;
    }

    if (comentarioEnEdicionFeed) {
        ejecutarEdicionComentarioFeed(comentarioEnEdicionFeed.idComentario, contenido, comentarioEnEdicionFeed.idPost);
        cerrarModalEditarFeed();
    }
}

async function ejecutarEdicionComentarioFeed(idComentario, contenido, idPost) {
    try {
        const res = await TattooDay.apiFetch('comentarios.php', {
            method: 'PUT',
            body: JSON.stringify({ id_comentario: idComentario, contenido: contenido })
        });
        
        if (res.ok) {
            TattooDay.notify('Comentario actualizado', { type: 'success' });
            await cargarComentarios(idPost);
        } else {
            const errorMsg = res.data?.error || 'Error al editar comentario';
            TattooDay.notify(errorMsg, { type: 'error' });
        }
    } catch (e) {
        TattooDay.notify('Error: ' + e.message, { type: 'error' });
    }
}

async function ejecutarEliminacionComentarioFeed(idComentario, idPost) {
    try {
        const res = await TattooDay.apiFetch('comentarios.php', {
            method: 'DELETE',
            body: JSON.stringify({ id_comentario: idComentario })
        });
        if (res.ok) {
            TattooDay.notify('Comentario eliminado', { type: 'success' });
            await cargarComentarios(idPost);
        } else {
            const errorMsg = res.data?.error || 'Error al eliminar';
            TattooDay.notify(errorMsg, { type: 'error' });
        }
    } catch (e) {
        TattooDay.notify('Error: ' + e.message, { type: 'error' });
    }
}

export function initComentariosUI() {
    // Modal Confirmación
    document.getElementById('btn-cancelar-modal-feed').addEventListener('click', cerrarModalFeed);
    document.getElementById('btn-confirmar-modal-feed').addEventListener('click', confirmarAccionFeed);

    // Modal Edición
    document.getElementById('btn-cancelar-editar-feed').addEventListener('click', cerrarModalEditarFeed);
    document.getElementById('btn-guardar-editar-feed').addEventListener('click', guardarEdicionComentarioFeed);
    
    document.getElementById('textarea-editar-comentario-feed').addEventListener('input', (e) => {
        document.getElementById('contador-caracteres-feed').textContent = e.target.value.length;
    });
}