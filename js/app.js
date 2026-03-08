(function(window){
    // Namespace to avoid polluting global scope
    const TD = {};

    TD.apiFetch = async function(path, options = {}){
        options.headers = options.headers || {};
        if (options.body && typeof options.body === 'object' && !(options.body instanceof FormData)) {
            options.headers['Content-Type'] = 'application/json';
            options.body = JSON.stringify(options.body);
        }
        options.credentials = 'same-origin';
        const res = await fetch(path, options);
        const ct = res.headers.get('Content-Type') || '';
        // Always read as text once to avoid "body stream already read" errors.
        const text = await res.text();
        if (ct.includes('application/json')) {
            try {
                const json = JSON.parse(text);
                return { ok: res.ok, status: res.status, data: json };
            } catch (err) {
                console.error('Invalid JSON response from', path, 'status', res.status, 'response:', text);
                return { ok: res.ok, status: res.status, data: null, text };
            }
        }
        // Non-JSON response
        console.error('Non-JSON response from', path, 'status', res.status, 'response:', text);
        return { ok: res.ok, status: res.status, data: null, text };
    };

    // Session is obtained from server-side via `auth.php` and cached here.
    TD._session = { autenticado: false, rol: null, nombre: null, id: null };
    TD.refreshSession = async function(){
        try {
            const res = await TD.apiFetch('auth.php', { method: 'GET' });
            // Handle 401 (not authenticated) silently - it's expected for unauthenticated users
            if (res.status === 401) {
                TD._session = { autenticado: false, rol: null, nombre: null, id: null };
                return TD._session;
            }
            if (res.ok && res.data) {
                TD._session = {
                    autenticado: !!res.data.autenticado,
                    rol: res.data.rol || null,
                    nombre: res.data.nombre || null,
                    id: res.data.id || null
                };
                return TD._session;
            }
        } catch (e) {
            console.error("Error refreshing session:", e); // Added console.error
            // network or server error -> keep session as unauthenticated
        }
        TD._session = { autenticado: false, rol: null, nombre: null, id: null };
        return TD._session;
    };

    TD.getSession = function(){
        return TD._session;
    };

    TD.logout = async function(){
        try {
            await TD.apiFetch('logout.php', { method: 'POST' });
        } catch (e) {
            console.error("Error logging out:", e); // Added console.error
        }
        TD._session = { autenticado: false, rol: null, nombre: null, id: null };
        window.location.href = 'index.html';
    };

    // Common menu initialization
    TD.initMenu = function(){
        const updateMenuVisibility = async () => {
            await TD.refreshSession(); // Refresh session for menu initialization
            const session = TD.getSession();

            // Show/hide authenticated vs unauthenticated menus
            // Use !important inline styles to override CSS defaults
            document.querySelectorAll('#menuAutenticado').forEach(el => {
                el.style.setProperty('display', session.autenticado ? 'inline-block' : 'none', 'important');
            });
            document.querySelectorAll('#menuNoAutenticado').forEach(el => {
                el.style.setProperty('display', session.autenticado ? 'none' : 'inline-block', 'important');
            });

            // Update logo behavior: when authenticated, do NOT allow navigating back to index.html
            const logoAnchor = document.querySelector('.site-brand a');
            if (logoAnchor) {
                // Remove all existing click listeners by cloning
                const newAnchor = logoAnchor.cloneNode(true);
                logoAnchor.parentNode.replaceChild(newAnchor, logoAnchor);

                // If user is authenticated, point logo to dashboard
                if (session.autenticado) {
                    newAnchor.setAttribute('href', 'inicio-usuario.html');
                    newAnchor.addEventListener('click', (e) => {
                        e.preventDefault();
                        window.location.href = 'inicio-usuario.html';
                    });
                } else {
                    // Not authenticated -> logo goes to public index
                    newAnchor.setAttribute('href', 'index.html');
                }
            }

            // Menu account interactions for authenticated users
            if (session.autenticado) {
                const menuCuentaBtn = document.querySelector('.btn-cuenta');
                const dropdown = document.getElementById('menuCuenta');
                if (menuCuentaBtn && dropdown) {
                    menuCuentaBtn.addEventListener('mouseenter', () => dropdown.classList.add('show'));
                    dropdown.addEventListener('mouseleave', () => dropdown.classList.remove('show'));
                }
            }
        };

        // Execute immediately if DOM is ready, or on DOMContentLoaded
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', updateMenuVisibility);
        } else {
            updateMenuVisibility();
        }
    };

    TD.requireAuth = async function(requiredRole){
        const s = await TD.refreshSession();
        if (!s.autenticado) {
            window.location.href = 'login.html';
            return false;
        }
        if (requiredRole && s.rol !== requiredRole) {
            // client-side guard; server must enforce as well
            return false;
        }
        return true;
    };

    // Toast system
    function ensureContainer(){
        let c = document.querySelector('.td-toast-container');
        if (!c) {
            c = document.createElement('div');
            c.className = 'td-toast-container';
            document.body.appendChild(c);
        }
        return c;
    }

    TD.toast = function(message, type = 'info', timeout = 4000){
        if (typeof message === 'object') message = JSON.stringify(message);
        const container = ensureContainer();
        const el = document.createElement('div');
        el.className = `td-toast td-toast--${type}`;
        el.textContent = message;
        container.appendChild(el);
        const remove = () => { if (el.parentNode) el.parentNode.removeChild(el); };
        const t = setTimeout(remove, timeout);
        el.addEventListener('click', () => { clearTimeout(t); remove(); });
    };

    TD.notify = function(msg, opts = {}){
        const type = opts.type || 'info';
        const timeout = opts.timeout || 5000;
        TD.toast(msg, type, timeout);
    };

    // === Functions for mi-perfil-artista.html ===
    TD.cargarJSON = async function(url) {
        try {
            const res = await TD.apiFetch(url, { method: 'GET', headers: { 'Cache-Control': 'no-cache' } });
            if (!res.ok) {
                console.warn('Fallo al cargar (http):', url, res.status, res.text || res.data);
                return null;
            }
            if (res.data) return res.data;
            // If server returned non-JSON, log and return null
            console.warn('Fallo al cargar (no-JSON):', url, res.text);
            return null;
        } catch (err) {
            console.warn('Fallo al cargar:', url, err);
            return null;
        }
    };

    TD.cambiarFotoPerfil = async function() {
        const fileInput = document.getElementById('inputFotoPerfil');
        const file = fileInput.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (e) => {
            const imgData = e.target.result;
            // Show preview immediately
            document.getElementById('fotoPerfilActual').src = imgData;

            const res = await TD.apiFetch('perfil.php', {
                method: 'POST',
                body: { foto: imgData }
            });
            if (res.ok && res.data.exito) {
                // If server returned the saved path, use it so images come from server URL
                if (res.data.foto_perfil) {
                    document.getElementById('fotoPerfilActual').src = res.data.foto_perfil;
                }
                TD.notify('Foto de perfil actualizada ✅', {type:'success'});
            } else {
                TD.notify('Error al guardar foto ❌', {type:'error'});
            }
        };
        reader.readAsDataURL(file);
    };

    TD.guardarPerfil = async function(e) {
        e.preventDefault();

        // Obtener ids de estilos desde la UI de tags (si existe)
        let estilosSeleccionados = [];
        const tagElems = document.querySelectorAll('#estilosPerfilTags .tag');
        if (tagElems && tagElems.length) {
            estilosSeleccionados = Array.from(tagElems).map(t => parseInt(t.dataset.id || 0)).filter(n => n > 0);
        } else {
            // Backwards compatibility: fallback a select (si existiera)
            estilosSeleccionados = Array.from(
                document.querySelectorAll('#estilosPerfil option:checked')
            ).map(opt => parseInt(opt.value));
        }

        const perfil = {
            nombre: document.getElementById('nombrePerfil').value.trim(),
            estudio: document.getElementById('estudioPerfil').value.trim(),
            telefono: document.getElementById('telefonoPerfil').value.trim(),
            instagram: document.getElementById('instagramPerfil').value.trim(),
            direccion: document.getElementById('direccionPerfil').value.trim(),
            descripcion: document.getElementById('descripcionPerfil').value.trim(),
            estilos: estilosSeleccionados
        };

        if (!perfil.nombre || !perfil.estudio || !perfil.telefono || !perfil.direccion) {
            TD.notify('Todos los campos obligatorios deben llenarse ❌', {type:'error'});
            return;
        }

        try {
            const res = await TD.apiFetch('perfil.php', {
                method: 'POST',
                body: perfil
            });
            if (res.ok && res.data.exito) {
                TD.notify('Perfil actualizado con éxito ✅', {type:'success'});
                await TD.refreshSession();
            } else {
                TD.notify('Error al guardar: ' + (res.data.error || 'Desconocido') + ' ❌', {type:'error'});
            }
        } catch (err) {
            TD.notify('Error de conexión con el servidor ❌', {type:'error'});
        }
    };

    TD.subirNuevaObra = async function(e) {
        e.preventDefault();
        const fileInput = document.getElementById('inputImagenPost');
        if (!fileInput.files.length) {
            TD.notify('Selecciona una imagen ❌', {type:'error'});
            return;
        }

        const reader = new FileReader();
        reader.onload = async () => {
            const data = {
                imagen: reader.result,
                descripcion: document.getElementById('descPost').value.trim(),
                estilo: document.getElementById('estiloPost').value,
                cliente: document.getElementById('clientePost').value.trim()
            };

            if (!data.descripcion || !data.estilo) {
                TD.notify('Descripción y estilo son obligatorios ❌', {type:'error'});
                return;
            }

            try {
                const res = await TD.apiFetch('posts.php', {
                    method: 'POST',
                    body: data
                });
                if (res.ok && res.data.exito) {
                    TD.notify('¡Obra publicada con éxito! ✅', {type:'success'});
                    document.getElementById('formNuevoPost').reset();
                    document.getElementById('vistaPreviaPost').innerHTML = '';
                    await TD.cargarMisObras(); // actualizar galería
                } else {
                    TD.notify('Error al publicar: ' + (res.data.error || 'Desconocido') + ' ❌', {type:'error'});
                }
            } catch (err) {
                TD.notify('Error de conexión ❌', {type:'error'});
            }
        };
        reader.readAsDataURL(fileInput.files[0]);
    };

    TD.cargarMisObras = async function() {
        const contenedor = document.getElementById('galeria-mis-obras');
        if (!contenedor) return; // Ensure the element exists

        try {
            // Request only the posts for the currently authenticated artist
            const res = await TD.apiFetch('posts.php?mis=1');
            const posts = res.data; // data contains the posts array

            if (!res.ok || !posts || posts.length === 0) {
                contenedor.innerHTML = '<p class="gallery-placeholder-text">Aún no has publicado obras.</p>';
                return;
            }
            contenedor.innerHTML = posts.map(p => {
                const fecha = new Date(p.fecha_publicacion).toLocaleDateString('es-ES', {
                    day: '2-digit', month: 'short'
                });
                const estiloDisplay = (p.estilo_nombre && p.estilo_nombre !== null) ? p.estilo_nombre : (p.estilo || p.estilo_id || '');
                return `
                    <div class="obra-item">
                        <img src="${p.imagen}" alt="${p.descripcion}">
                            <div class="post-likes-badge">${p.num_likes || 0}</div>
                            <div class="obra-info">
                            <div><strong>${estiloDisplay}</strong></div>
                            <div>${p.descripcion.substring(0, 30)}${p.descripcion.length > 30 ? '…' : ''}</div>
                                <div class="obra-fecha">${fecha}</div>
                            </div>
                            <div class="obra-comentario">
                                <form class="form-comentar" data-id-post="${p.id_post}">
                                    <textarea name="texto" placeholder="Escribe un comentario..." required></textarea>
                                    <button type="submit">Comentar</button>
                                </form>
                            </div>
                                <div class="obra-delete">
                                    <button class="btn-delete-post" data-id-post="${p.id_post}">Eliminar</button>
                                </div>
                        </div>
                `;
            }).join('');
        } catch (e) {
            console.error('Error al cargar obras:', e);
            contenedor.innerHTML = '<p class="gallery-placeholder-text">Error al cargar obras.</p>';
        }
    };

        // Manejo delegación de envío de comentarios en la galería de obras
        document.addEventListener('submit', async (ev) => {
            const form = ev.target;
            if (form && form.classList && form.classList.contains('form-comentar')) {
                ev.preventDefault();
                const id_post = parseInt(form.getAttribute('data-id-post'));
                const textarea = form.querySelector('textarea[name="texto"]');
                if (!textarea || !textarea.value.trim()) {
                    TD.notify('El comentario no puede estar vacío', {type: 'warning'});
                    return;
                }
                await TD.enviarComentario(id_post, textarea.value.trim());
                textarea.value = '';
            }
        });

        TD.enviarComentario = async function(id_post, texto) {
            const s = await TD.refreshSession();
            if (!s.autenticado) {
                TD.notify('Debes iniciar sesión para comentar', {type:'info'});
                window.location.href = 'login.html';
                return;
            }
            try {
                const res = await TD.apiFetch('comentarios.php', {
                    method: 'POST',
                    body: { id_post: id_post, texto: texto }
                });
                if (res.ok && res.data && res.data.exito) {
                    TD.notify('Comentario enviado', {type:'success'});
                } else {
                    TD.notify('Error al enviar comentario: ' + (res.data && res.data.error ? res.data.error : 'Desconocido'), {type:'error'});
                }
            } catch (e) {
                console.error('Error enviando comentario:', e);
                TD.notify('Error al enviar comentario', {type:'error'});
            }
        };

    TD.initArtistProfilePage = function() {
        document.addEventListener('DOMContentLoaded', async () => { // Wrapped in DOMContentLoaded
            const accesoDenegado = document.getElementById('acceso-denegado');
            const panelArtista = document.getElementById('panel-artista');

            if (panelArtista) { // Check if we are on the artist profile page
                const s = await TD.refreshSession(); // Refresh session here
                if (!s.autenticado || s.rol !== 'artista') {
                    if (accesoDenegado) accesoDenegado.style.display = 'block';
                    if (panelArtista) panelArtista.style.display = 'none';
                    return;
                }
                if (accesoDenegado) accesoDenegado.style.display = 'none';
                if (panelArtista) panelArtista.style.display = 'block';

                const perfil = await TD.cargarJSON('perfil.php');
                if (perfil) {
                    document.getElementById('nombrePerfil').value = perfil.nombre || '';
                    document.getElementById('estudioPerfil').value = perfil.nombre_estudio || '';
                    document.getElementById('telefonoPerfil').value = perfil.telefono || '';
                    document.getElementById('instagramPerfil').value = perfil.instagram || '';
                    document.getElementById('direccionPerfil').value = perfil.direccion_estudio || '';
                    document.getElementById('descripcionPerfil').value = perfil.descripcion || '';
                    if (perfil.foto_perfil) {
                        document.getElementById('fotoPerfilActual').src = perfil.foto_perfil;
                    }
                    if (perfil.estilos) {
                            // Renderizar tags a partir del string "estilos" (CSV de nombres)
                            const estilos = perfil.estilos.split(',').map(s => s.trim()).filter(Boolean);
                            const datalist = document.getElementById('estilosDatalist');
                            const tagsContainer = document.getElementById('tagsContainer');
                            if (tagsContainer) {
                                tagsContainer.innerHTML = '';
                                estilos.forEach(name => {
                                    // Buscar option en datalist con ese valor
                                    let id = 0;
                                    if (datalist) {
                                        const opt = Array.from(datalist.options).find(o => o.value === name);
                                        if (opt && opt.dataset && opt.dataset.id) id = parseInt(opt.dataset.id);
                                    }
                                    const tag = document.createElement('span');
                                    tag.className = 'tag';
                                    tag.dataset.id = id || 0;
                                    tag.textContent = name;
                                    const close = document.createElement('button');
                                    close.type = 'button';
                                    close.className = 'tag-remove';
                                    close.textContent = '×';
                                    close.addEventListener('click', () => tag.remove());
                                    tag.appendChild(close);
                                    tagsContainer.appendChild(tag);
                                });
                            }
                    }
                }

                await TD.cargarMisObras();

                // Inicializar tag input para estilos (agregar desde datalist)
                const estiloInput = document.getElementById('estiloTagInput');
                const tagsContainer = document.getElementById('tagsContainer');
                if (estiloInput && tagsContainer) {
                    const addTagFromInput = () => {
                        const val = estiloInput.value.trim();
                        if (!val) return;
                        // Evitar duplicados
                        if (Array.from(tagsContainer.children).some(t => t.firstChild && t.firstChild.nodeValue === val)) {
                            estiloInput.value = '';
                            return;
                        }
                        // Buscar id en datalist
                        let id = 0;
                        const datalist = document.getElementById('estilosDatalist');
                        if (datalist) {
                            const opt = Array.from(datalist.options).find(o => o.value === val);
                            if (opt && opt.dataset && opt.dataset.id) id = parseInt(opt.dataset.id);
                        }
                        const tag = document.createElement('span');
                        tag.className = 'tag';
                        tag.dataset.id = id || 0;
                        tag.textContent = val;
                        const close = document.createElement('button');
                        close.type = 'button';
                        close.className = 'tag-remove';
                        close.textContent = '×';
                        close.addEventListener('click', () => tag.remove());
                        tag.appendChild(close);
                        tagsContainer.appendChild(tag);
                        estiloInput.value = '';
                    };

                    estiloInput.addEventListener('keydown', (ev) => {
                        if (ev.key === 'Enter' || ev.key === ',') {
                            ev.preventDefault();
                            addTagFromInput();
                        }
                    });
                    estiloInput.addEventListener('blur', () => addTagFromInput());
                }

                const menuCuentaBtn = document.querySelector('.btn-cuenta');
                const dropdown = document.getElementById('menuCuenta');
                if (menuCuentaBtn && dropdown) {
                    menuCuentaBtn.addEventListener('mouseenter', () => dropdown.classList.add('show'));
                    dropdown.addEventListener('mouseleave', () => dropdown.classList.remove('show'));
                }

                document.getElementById('formEditarPerfil').addEventListener('submit', TD.guardarPerfil);
                document.getElementById('inputFotoPerfil').addEventListener('change', TD.cambiarFotoPerfil);

                document.getElementById('inputImagenPost').addEventListener('change', (e) => {
                    const file = e.target.files[0];
                    if (file) {
                        const reader = new FileReader();
                        reader.onload = (e2) => {
                            document.getElementById('vistaPreviaPost').innerHTML =
                                `<img src="${e2.target.result}" alt="Vista previa de la obra">`;
                        };
                        reader.readAsDataURL(file);
                    }
                });
                document.getElementById('formNuevoPost').addEventListener('submit', TD.subirNuevaObra);
            }
        });
    };

    // === Functions for registro-tatuador.html ===
    TD.handleRegistroTatuador = async function(e) {
        e.preventDefault();

        const nombre = document.getElementById('nombre').value.trim();
        const correo = document.getElementById('correo').value.trim();
        const pass1 = document.getElementById('contrasena').value;
        const pass2 = document.getElementById('contrasena2').value;
        const nombre_estudio = document.getElementById('nombre_estudio').value.trim();
        const num_ssa = document.getElementById('num_ssa').value.trim();
        const direccion_estudio = document.getElementById('direccion_estudio').value.trim();
        const telefono = document.getElementById('telefono').value.trim();
        const instagram = document.getElementById('instagram').value.trim();

        if (!nombre || !correo || !pass1 || !pass2 || !nombre_estudio || !num_ssa || !direccion_estudio || !telefono) {
            TD.notify('Todos los campos obligatorios deben llenarse.', {type:'error'});
            return;
        }
        if (pass1 !== pass2) {
            TD.notify('Las contraseñas no coinciden.', {type:'warning'});
            return;
        }
        if (pass1.length < 6) {
            TD.notify('La contraseña debe tener al menos 6 caracteres.', {type:'warning'});
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
            TD.notify('Correo electrónico inválido.', {type:'warning'});
            return;
        }

        try {
            const res = await TD.apiFetch('registro.php', {
                method: 'POST',
                body: {
                    tipo: 'artista',
                    nombre,
                    correo,
                    contrasena: pass1,
                    nombre_estudio,
                    num_ssa,
                    direccion_estudio,
                    telefono,
                    instagram
                }
            });

            if (res.ok && res.data.exito) {
                TD.notify('Registro exitoso. ¡Bienvenido, ' + nombre + '!', {type:'success'});
                window.location.href = 'login.html';
            } else {
                TD.notify(res.data.error || 'Error al registrar. Intenta nuevamente.', {type:'error'});
            }
        } catch (err) {
            console.error(err);

            TD.notify('Error de conexión con el servidor. Asegúrate de tener PHP corriendo (ej: XAMPP).', {type:'error'});
        }
    };

    TD.initRegistroTatuadorPage = function() {
        document.addEventListener('DOMContentLoaded', () => { // Wrapped in DOMContentLoaded
            const formRegistroTatuador = document.getElementById('formRegistroTatuador');
            if (formRegistroTatuador) {
                formRegistroTatuador.addEventListener('submit', TD.handleRegistroTatuador);
            }
        });
    };

    // === Functions for login.html ===
    TD.handleLogin = async function(e) {
        e.preventDefault();

        const correo = document.getElementById('correo').value.trim();
        const contrasena = document.getElementById('contrasena').value;

        console.log('Attempting login for:', correo);

        try {
            const res = await TD.apiFetch('login.php', {
                method: 'POST',
                body: { correo, contrasena }
            });

            console.log('Login response:', res);

            if (res.ok && res.data.exito) {
                console.log('Login successful, rol:', res.data.rol);
                TD._session = {
                    autenticado: true,
                    rol: res.data.rol,
                    nombre: res.data.nombre,
                    id: res.data.id
                };
                if (res.data.rol === 'artista') {
                    console.log('Redirecting to mi-perfil-artista.html');
                    window.location.href = 'mi-perfil-artista.html';
                } else {
                    console.log('Redirecting to inicio-usuario.html');
                    window.location.href = 'inicio-usuario.html';
                }
            } else {
                console.log('Login failed:', res.data);
                TD.notify(res.data.error || 'Error desconocido', {type:'error'});
            }
        } catch (err) {
            console.log('Fetch error:', err);
            TD.notify('Error de conexión. ¿Está corriendo el servidor PHP?', {type:'error'});
            console.error(err);
        }
    };

    TD.initLoginPage = function() {
        const formLogin = document.getElementById('formLogin');
        if (formLogin) {
            formLogin.addEventListener('submit', TD.handleLogin);
        }
    };
    window.TattooDay = TD;

    // Define post deletion helper and delegation
    TD.eliminarPost = async function(id_post) {
        if (!confirm('¿Estás seguro de que quieres eliminar este post? Esta acción no se puede deshacer.')) return;
        try {
            const res = await TD.apiFetch('posts.php', {
                method: 'DELETE',
                body: { id_post: id_post }
            });
            if (res.ok && res.data && res.data.exito) {
                TD.notify('Post eliminado con éxito ✅', {type:'success'});
                await TD.cargarMisObras();
            } else {
                TD.notify('Error al eliminar: ' + (res.data && res.data.error ? res.data.error : 'Desconocido') + ' ❌', {type:'error'});
            }
        } catch (e) {
            console.error('Error eliminando post:', e);
            TD.notify('Error al eliminar post ❌', {type:'error'});
        }
    };

    // Delegación: capturar clicks en botones .btn-delete-post
    document.addEventListener('click', (ev) => {
        const btn = ev.target.closest && ev.target.closest('.btn-delete-post');
        if (btn) {
            const id = parseInt(btn.dataset.idPost || btn.getAttribute('data-id-post') || 0);
            if (id) TD.eliminarPost(id);
        }
    });

    // Expose some helpers on window for pages that use inline `onclick` handlers
    window.cambiarFotoPerfil = async function() {
        if (typeof TD.cambiarFotoPerfil === 'function') return TD.cambiarFotoPerfil();
    };
    window.cerrarSesion = async function() {
        if (typeof TD.logout === 'function') return TD.logout();
    };
    window.irPerfil = async function() {
        await TD.refreshSession();
        const s = TD.getSession();
        if (s.rol === 'artista') {
            window.location.href = 'mi-perfil-artista.html';
        } else if (s.rol === 'cliente') {
            window.location.href = 'mi-perfil-usuario.html';
        } else {
            window.location.href = 'inicio-usuario.html';
        }
    };
    window.irInicio = function() { window.location.href = 'inicio-usuario.html'; };

    // === SISTEMA DE LIKES ===
    TD.darLike = async function(id_post, elemento) {
        const s = await TD.refreshSession();
        if (!s.autenticado) {
            TD.notify('Debes iniciar sesión para dar like', {type:'info'});
            window.location.href = 'login.html';
            return;
        }

        const res = await TD.apiFetch('likes.php', {
            method: 'POST',
            body: { id_post: id_post }
        });

        if (res.ok) {
            // Cambiar apariencia del botón
            const btnLike = elemento.target.closest('.btn-like');
            btnLike.classList.add('liked');

            // Actualizar contador
            const contador = btnLike.querySelector('.num-likes');
            if (contador) {
                const nums = await TD.obtenerLikes(id_post);
                contador.textContent = nums.num_likes;
            }
            TD.notify('¡Te encantó! 💛', {type:'success', timeout: 2000});
        } else {
            TD.notify('Error al dar like ❌', {type:'error'});
        }
    };

    TD.quitarLike = async function(id_post, elemento) {
        const s = await TD.refreshSession();
        if (!s.autenticado) return;

        const res = await TD.apiFetch(`likes.php?id_post=${id_post}`, {
            method: 'DELETE'
        });

        if (res.ok) {
            const btnLike = elemento.target.closest('.btn-like');
            btnLike.classList.remove('liked');

            const contador = btnLike.querySelector('.num-likes');
            if (contador) {
                const nums = await TD.obtenerLikes(id_post);
                contador.textContent = nums.num_likes;
            }
            TD.notify('Like removido', {type:'info', timeout: 2000});
        }
    };

    TD.obtenerLikes = async function(id_post) {
        const res = await TD.apiFetch(`likes.php?id_post=${id_post}`, {
            method: 'GET'
        });
        return res.data;
    };

    TD.toggleLike = async function(id_post, evento) {
        evento.stopPropagation();
        const s = await TD.refreshSession();
        if (!s.autenticado) {
            TD.notify('Debes iniciar sesión para dar like', {type:'info'});
            window.location.href = 'login.html';
            return;
        }

        const nums = await TD.obtenerLikes(id_post);
        if (nums.ya_dio_like) {
            await TD.quitarLike(id_post, evento);
        } else {
            await TD.darLike(id_post, evento);
        }
    };

    // === FEED INTELIGENTE ===
    TD.cargarFeed = async function(tipo = 'reciente', estilo = '', limite = 20, offset = 0) {
        let url = `feed.php?tipo=${tipo}&limit=${limite}&offset=${offset}`;
        if (estilo) url += `&estilo=${encodeURIComponent(estilo)}`;

        const res = await TD.apiFetch(url, { method: 'GET' });
        return res.data || [];
    };

    // Common initializations (reverted to individual DOMContentLoaded calls for robustness)
    TD.initMenu();
    TD.initArtistProfilePage();
    TD.initRegistroTatuadorPage();
    TD.initLoginPage();

    /* ════════════════════════════════════════════════════════════
       UX v2 — Hamburger · Ripple · Scroll-Top · Lazy img · Animations
       ════════════════════════════════════════════════════════════ */
    TD.initUX = function () {

        // ── 1. Hamburger menu ──────────────────────────────────────
        const hamburger = document.querySelector('.hamburger');
        const mobileOverlay = document.querySelector('.nav-mobile-overlay');
        if (hamburger && mobileOverlay) {
            hamburger.addEventListener('click', () => {
                const open = hamburger.classList.toggle('open');
                mobileOverlay.classList.toggle('open', open);
                document.body.style.overflow = open ? 'hidden' : '';
                hamburger.setAttribute('aria-expanded', open);
            });
            // Cerrar al hacer clic en un enlace del overlay
            mobileOverlay.querySelectorAll('a, button').forEach(el => {
                el.addEventListener('click', () => {
                    hamburger.classList.remove('open');
                    mobileOverlay.classList.remove('open');
                    document.body.style.overflow = '';
                });
            });
            // Cerrar con ESC
            document.addEventListener('keydown', e => {
                if (e.key === 'Escape' && hamburger.classList.contains('open')) {
                    hamburger.classList.remove('open');
                    mobileOverlay.classList.remove('open');
                    document.body.style.overflow = '';
                }
            });
        }

        // ── 2. Ripple en botones ───────────────────────────────────
        function addRipple(e) {
            const btn = e.currentTarget;
            const rect = btn.getBoundingClientRect();
            const size = Math.max(rect.width, rect.height);
            const x = e.clientX - rect.left - size / 2;
            const y = e.clientY - rect.top  - size / 2;
            const ripple = document.createElement('span');
            ripple.className = 'ripple-effect';
            ripple.style.cssText = `width:${size}px;height:${size}px;left:${x}px;top:${y}px`;
            btn.appendChild(ripple);
            ripple.addEventListener('animationend', () => ripple.remove());
        }
        document.querySelectorAll('.btn, .btn-primary, .btn-outline, .nav-tab, .feed-tab').forEach(btn => {
            btn.addEventListener('click', addRipple);
        });
        // También para botones que se creen dinámicamente
        document.addEventListener('click', e => {
            const btn = e.target.closest('.btn, .btn-primary, .btn-outline');
            if (btn && !btn.dataset.rippleBound) {
                btn.dataset.rippleBound = '1';
                addRipple.call({ currentTarget: btn }, e);
            }
        });

        // ── 3. Scroll-to-top button ────────────────────────────────
        const scrollBtn = document.createElement('button');
        scrollBtn.className = 'scroll-top-btn';
        scrollBtn.innerHTML = '<i class="bi bi-arrow-up"></i>';
        scrollBtn.setAttribute('aria-label', 'Volver arriba');
        scrollBtn.title = 'Volver arriba';
        document.body.appendChild(scrollBtn);
        window.addEventListener('scroll', () => {
            scrollBtn.classList.toggle('visible', window.scrollY > 400);
        }, { passive: true });
        scrollBtn.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });

        // ── 4. Lazy-load imágenes con fade ─────────────────────────
        if ('IntersectionObserver' in window) {
            const imgObserver = new IntersectionObserver((entries, obs) => {
                entries.forEach(entry => {
                    if (!entry.isIntersecting) return;
                    const img = entry.target;
                    if (img.dataset.src) {
                        img.src = img.dataset.src;
                        img.removeAttribute('data-src');
                    }
                    img.addEventListener('load',  () => img.classList.add('loaded'), { once: true });
                    img.addEventListener('error', () => img.classList.add('loaded'), { once: true });
                    // Si ya cargó (caché)
                    if (img.complete) img.classList.add('loaded');
                    obs.unobserve(img);
                });
            }, { rootMargin: '200px' });

            document.querySelectorAll('img[loading="lazy"]').forEach(img => {
                imgObserver.observe(img);
                if (img.complete) img.classList.add('loaded');
            });
        } else {
            // Fallback: mostrar todas
            document.querySelectorAll('img[loading="lazy"]').forEach(img => img.classList.add('loaded'));
        }

        // ── 5. Animaciones de entrada (IntersectionObserver) ───────
        if ('IntersectionObserver' in window) {
            const fadeObserver = new IntersectionObserver((entries, obs) => {
                entries.forEach(entry => {
                    if (!entry.isIntersecting) return;
                    entry.target.classList.add('animate-in');
                    obs.unobserve(entry.target);
                });
            }, { threshold: 0.08 });

            // Observar cards que aparezcan DESPUÉS de la carga inicial
            const cardObserverTarget = document.querySelector('#feed-container, #resultados-artistas, .contenedor-principal');
            if (cardObserverTarget) {
                const mutObs = new MutationObserver(mutations => {
                    mutations.forEach(m => {
                        m.addedNodes.forEach(node => {
                            if (node.nodeType !== 1) return;
                            if (node.classList?.contains('artista-card') ||
                                node.classList?.contains('tarjeta-estilo')) {
                                node.style.opacity = '0';
                                fadeObserver.observe(node);
                            }
                        });
                    });
                });
                mutObs.observe(cardObserverTarget, { childList: true, subtree: true });
            }
        }

        // ── 6. Like con animación heartbeat ───────────────────────
        document.addEventListener('click', e => {
            const btn = e.target.closest('.btn-like');
            if (!btn) return;
            btn.classList.remove('liked');
            void btn.offsetWidth; // reflow para reiniciar animación
            btn.classList.add('liked');
            btn.addEventListener('animationend', () => btn.classList.remove('liked'), { once: true });
        });

        // ── 7. Tabs con scroll activo en mobile ────────────────────
        document.querySelectorAll('.nav-tabs, .feed-tabs').forEach(container => {
            const activeTab = container.querySelector('.active, [aria-selected="true"]');
            if (activeTab) {
                setTimeout(() => {
                    activeTab.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
                }, 150);
            }
            // Al cambiar de tab, centrar en scroll
            container.addEventListener('click', e => {
                const tab = e.target.closest('.nav-tab, .feed-tab');
                if (tab) {
                    setTimeout(() => {
                        tab.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
                    }, 100);
                }
            });
        });

        // ── 8. Formularios: focus visual mejorado ─────────────────
        document.querySelectorAll('input, textarea, select').forEach(el => {
            el.addEventListener('focus', () => el.closest('.form-group, .mb-3')?.classList.add('field-focus'));
            el.addEventListener('blur',  () => el.closest('.form-group, .mb-3')?.classList.remove('field-focus'));
        });

        // ── 9. Título de página dinámico ──────────────────────────
        const page = location.pathname.split('/').pop().replace('.html','');
        const titles = {
            'inicio-usuario':     'Inicio — TattooDay',
            'mi-perfil-artista':  'Mi Perfil — TattooDay',
            'mi-perfil-usuario':  'Mi Perfil — TattooDay',
            'perfil-artista':     'Perfil Artista — TattooDay',
            'registro-usuario':   'Registro — TattooDay',
            'registro-tatuador':  'Registro Artista — TattooDay',
            'login':              'Iniciar Sesión — TattooDay',
            'informacion':        'Estilos — TattooDay',
        };
        if (titles[page]) document.title = titles[page];
    };

    // Iniciar UX al cargar DOM
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => TD.initUX());
    } else {
        TD.initUX();
    }

})(window);

