// js/feed.js

let tipoFeedActual = 'reciente';
let estiloActual = '';
let likesInterval = null;
let comentariosInterval = null;

// Función auxiliar
async function cargarJSON(url) {
    try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
    } catch (err) {
        console.warn('Fallo al cargar:', url, '- usando fallback');
        return null;
    }
}

async function cargarFeed(tipo, estilo) {
    const contenedor = document.getElementById('feed-posts');
    // contenedor.innerHTML = '<p style="text-align:center; padding:20px;">Cargando...</p>';
    
    const posts = await TattooDay.cargarFeed(tipo, estilo, 20, 0);
    renderizarFeed(posts);
}

function renderizarFeed(posts) {
    const contenedor = document.getElementById('feed-posts');
    if (posts.length === 0) {
        contenedor.innerHTML = '<p style="text-align:center; color:#aaa; padding:40px;">No hay posts para mostrar</p>';
        return;
    }
    
    contenedor.innerHTML = posts.map(p => {
        const estiloDisplay = p.estilo_nombre || p.estilo || '';
        const yaDio = p.ya_dio_like ? 'liked' : '';
        const numLikes = p.likes_actuales || p.num_likes || 0;
        
        return `
        <div class="post-card" data-post-id="${p.id_post}">
            <div class="post-header">
                <img src="${p.foto_perfil || 'img/perfiles/default.png'}" alt="${p.artista_nombre}" class="link-perfil-artista" data-id="${p.id_artista}" style="cursor:pointer;">
                <div class="post-header-info">
                    <h4 class="link-perfil-artista" data-id="${p.id_artista}" style="cursor:pointer; margin:0;">${p.artista_nombre}</h4>
                    <p style="margin:0; font-size:0.85rem; color:#aaa;">${new Date(p.fecha_publicacion).toLocaleDateString('es-ES')}</p>
                    ${estiloDisplay ? `<div class="post-estilo" style="font-size:0.8rem; color:var(--color-accent); margin-top:4px;">${estiloDisplay}</div>` : ''}
                </div>
                <div style="text-align:right; font-size:0.85rem;">
                    <div style="color: var(--color-accent); font-weight: bold;">❤️ ${numLikes} likes</div>
                </div>
            </div>

            <img src="${p.imagen}" alt="${p.titulo}" class="post-imagen link-img-completa" data-src="${p.imagen}" style="cursor:pointer;">

            <div class="post-contenido">
                <p class="post-descripcion">${p.descripcion}</p>

                <div class="post-interacciones">
                    <button class="btn-like ${yaDio}" data-id="${p.id_post}" style="border:none; background:none; cursor:pointer; display:flex; align-items:center; gap:8px; color:#aaa; font-size:0.9rem;">
                        <span class="heart-icon">${p.ya_dio_like ? '❤️' : '🤍'}</span>
                        <span class="num-likes">${numLikes}</span>
                    </button>
                    <button class="btn-toggle-comentarios" data-id="${p.id_post}" style="border:none; background:none; cursor:pointer; display:flex; align-items:center; gap:4px; color:#aaa; font-size:0.9rem;">
                        💬 <span data-comentarios-count>${p.num_comentarios || 0}</span>
                    </button>
                </div>

                <!-- Sección de comentarios -->
                <div class="post-comentarios" id="comentarios-${p.id_post}" style="display:none; margin-top: 20px; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 15px;">
                    <div class="comentarios-lista" style="max-height: 300px; overflow-y: auto; margin-bottom: 15px;"></div>
                    <div style="display: flex; gap: 10px;">
                        <input type="text" class="comentario-input" placeholder="Escribe un comentario..." data-post="${p.id_post}" style="flex: 1; background: rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.2); color: #e6eef6; padding: 8px 12px; border-radius: 4px; font-size: 0.9rem;">
                        <button class="btn-comentar" data-post="${p.id_post}" style="background: var(--color-primary); color: white; border: none; padding: 8px 16px; border-radius: 4px; cursor: pointer; font-weight: bold;">Enviar</button>
                    </div>
                </div>
            </div>
        </div>
    `}).join('');

    attachFeedEvents();
    startPeriodicUpdates();
}

function attachFeedEvents() {
    // Likes
    document.querySelectorAll('.btn-like').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = btn.getAttribute('data-id');
            TattooDay.toggleLike(parseInt(id), e);
        });
    });

    // Perfil Artista
    document.querySelectorAll('.link-perfil-artista').forEach(el => {
        el.addEventListener('click', () => {
            window.location.href = `perfil-artista.html?id=${el.getAttribute('data-id')}`;
        });
    });

    // Imagen Completa
    document.querySelectorAll('.link-img-completa').forEach(el => {
        el.addEventListener('click', () => {
            window.open(el.getAttribute('data-src'), '_blank');
        });
    });

    // Comentarios (delegación al módulo global de comentarios)
    document.querySelectorAll('.btn-toggle-comentarios').forEach(btn => {
        btn.addEventListener('click', (e) => {
            if(window.toggleComentariosExternally) {
                window.toggleComentariosExternally(parseInt(btn.getAttribute('data-id')), e);
            }
        });
    });
    
    // Enviar Comentario
    document.querySelectorAll('.btn-comentar').forEach(btn => {
        btn.addEventListener('click', (e) => {
            if(window.enviarComentarioExternally) {
                window.enviarComentarioExternally(parseInt(btn.getAttribute('data-post')), e);
            }
        });
    });
}

function startPeriodicUpdates() {
    if (likesInterval) clearInterval(likesInterval);
    if (comentariosInterval) clearInterval(comentariosInterval);

    likesInterval = setInterval(actualizarLikesVisibles, 8000);
    comentariosInterval = setInterval(actualizarComentariosVisibles, 8000);
}

async function actualizarLikesVisibles() {
    const cards = document.querySelectorAll('.post-card');
    for (const card of Array.from(cards)) {
        const id = parseInt(card.getAttribute('data-post-id'));
        if (!id) continue;
        try {
            const nums = await TattooDay.obtenerLikes(id);
            const btn = card.querySelector('.btn-like');
            const badge = card.querySelector('.num-likes');
            const heart = card.querySelector('.heart-icon');
            if (badge && nums && typeof nums.num_likes !== 'undefined') {
                badge.textContent = nums.num_likes;
            }
            if (btn && nums) {
                if (nums.ya_dio_like) {
                    btn.classList.add('liked');
                    if (heart) heart.textContent = '❤️';
                } else {
                    btn.classList.remove('liked');
                    if (heart) heart.textContent = '🤍';
                }
            }
        } catch (e) { console.error(e); }
    }
}

async function actualizarComentariosVisibles() {
    const cards = document.querySelectorAll('.post-card');
    for (const card of Array.from(cards)) {
        const id = parseInt(card.getAttribute('data-post-id'));
        if (!id) continue;
        try {
            const res = await TattooDay.apiFetch(`comentarios.php?post=${id}`);
            const comentarios = res.data || [];
            const badge = card.querySelector('[data-comentarios-count]');
            if (badge) badge.textContent = comentarios.length;
        } catch (e) { console.error(e); }
    }
}

export function initFeed() {
    // Event Tabs Feed
    document.querySelectorAll('.feed-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.feed-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            tipoFeedActual = tab.getAttribute('data-feed-type');
            cargarFeed(tipoFeedActual, estiloActual);
        });
    });

    // Event Filtros Estilo
    document.querySelectorAll('.filter-estilo-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.filter-estilo-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            estiloActual = btn.getAttribute('data-estilo') === 'todos' ? '' : btn.getAttribute('data-estilo');
            cargarFeed(tipoFeedActual, estiloActual);
        });
    });

    // Carga inicial
    document.querySelector('.feed-tab')?.classList.add('active');
    document.querySelector('.filter-estilo-btn')?.classList.add('active');
    cargarFeed('reciente', '');
}