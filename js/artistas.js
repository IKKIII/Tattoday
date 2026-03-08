// js/artistas.js

const estadosCiudades = {
    'Aguascalientes': ['Aguascalientes', 'Jesús María', 'San Francisco de los Romo'],
    'Baja California': ['Tijuana', 'Mexicali', 'Ensenada', 'Rosarito'],
    'Baja California Sur': ['La Paz', 'Los Cabos', 'Ciudad Constitución'],
    'Campeche': ['Campeche', 'Calkiní', 'Champotón'],
    'Chiapas': ['Tuxtla Gutiérrez', 'San Cristóbal', 'Tapachula', 'Comitán'],
    'Chihuahua': ['Chihuahua', 'Juárez', 'Delicias', 'Parral'],
    'Ciudad de México': ['Centro', 'Coyoacán', 'Benito Juárez', 'Cuauhtémoc', 'Iztapalapa'],
    'Coahuila': ['Saltillo', 'Torreón', 'Monclova', 'Piedras Negras'],
    'Colima': ['Colima', 'Manzanillo', 'Tecomán'],
    'Durango': ['Durango', 'Gómez Palacio', 'Lerdo'],
    'Estado de México': ['Toluca', 'Naucalpán', 'Ecatepec', 'Tlalnepantla'],
    'Guanajuato': ['León', 'Guanajuato', 'Irapuato', 'San Miguel de Allende', 'Celaya'],
    'Guerrero': ['Acapulco', 'Chilpancingo', 'Zihuatanejo', 'Taxco'],
    'Hidalgo': ['Pachuca', 'Tulancingo', 'Actopan', 'Tula'],
    'Jalisco': ['Guadalajara', 'Puerto Vallarta', 'Zapopan', 'Tlaquepaque', 'Tonalá'],
    'Michoacán': ['Morelia', 'Uruapan', 'Zamora', 'Lázaro Cárdenas'],
    'Morelos': ['Cuernavaca', 'Jiutepec', 'Cuautla', 'Yautepec'],
    'Nayarit': ['Tepic', 'Bahía de Banderas', 'Xalisco'],
    'Nuevo León': ['Monterrey', 'San Nicolás', 'San Pedro', 'Guadalupe', 'Apodaca'],
    'Oaxaca': ['Oaxaca de Juárez', 'Salina Cruz', 'Puerto Escondido', 'Tlacolula'],
    'Puebla': ['Puebla', 'Cholula', 'Tehuacán', 'Zacatlán', 'Izúcar de Matamoros'],
    'Querétaro': ['Querétaro', 'San Juan del Río', 'Tequisquiapan'],
    'Quintana Roo': ['Cancún', 'Playa del Carmen', 'Tulum', 'Cozumel', 'Chetumal'],
    'San Luis Potosí': ['San Luis Potosí', 'Ciudad Valles', 'Matehuala'],
    'Sinaloa': ['Culiacán', 'Mazatlán', 'Los Mochis', 'Ahome'],
    'Sonora': ['Hermosillo', 'Obregón', 'Navojoa', 'Puerto Peñasco'],
    'Tabasco': ['Villahermosa', 'Comalcalco', 'Paraíso'],
    'Tamaulipas': ['Ciudad Victoria', 'Tampico', 'Matamoros', 'Reynosa'],
    'Tlaxcala': ['Tlaxcala', 'Apizaco', 'Huamantla'],
    'Veracruz': ['Veracruz', 'Xalapa', 'Orizaba', 'Córdoba', 'Coatzacoalcos'],
    'Yucatán': ['Mérida', 'Progreso', 'Motul', 'Ticul'],
    'Zacatecas': ['Zacatecas', 'Fresnillo', 'Sombrerete']
};

async function cargarArtistas() {
    const res = await TattooDay.apiFetch('artistas.php');
    const artistas = (res && res.data && Array.isArray(res.data)) ? res.data : [];
    renderizarArtistas(artistas);
}

async function filtrarArtistas() {
    const nombre = document.getElementById('filtro-nombre').value.trim();
    const estado = document.getElementById('filtro-estado').value;
    const ciudad = document.getElementById('filtro-ciudad').value;
    let ubicacion = '';
    if (ciudad) ubicacion = ciudad;
    else if (estado) ubicacion = estado;

    const res = await TattooDay.apiFetch(`artistas.php?nombre=${encodeURIComponent(nombre)}&ubicacion=${encodeURIComponent(ubicacion)}`);
    const artistas = (res && res.data && Array.isArray(res.data)) ? res.data : [];
    renderizarArtistas(artistas);
}

function renderizarArtistas(artistas) {
    const contenedor = document.getElementById('resultados-artistas');
    if (artistas.length === 0) {
        contenedor.innerHTML = '<p style="grid-column:1/-1; text-align:center; color:#777;">No se encontraron artistas.</p>';
        return;
    }
    contenedor.innerHTML = artistas.map(a => `
        <div class="artista-card" data-id="${a.id_usuario}">
            <div class="artista-portada" style="background-image: url('${a.foto_perfil || 'img/portadas/default.jpg'}');"></div>
            <div class="artista-info">
                <img src="${a.foto_perfil || 'img/perfiles/default.png'}" alt="${a.nombre}">
                <div>
                    <div class="artista-nombre">${a.nombre}</div>
                    <div class="artista-contacto"><strong>Contacto:</strong> ${a.telefono || 'N/A'}</div>
                    <div class="artista-contacto"><strong>Dirección:</strong> ${a.direccion_estudio || 'N/A'}</div>
                    <div class="artista-descripcion">Especializado en ${a.estilos || 'varios estilos'}.</div>
                    <button class="btn-ver-perfil btn-ir-perfil-artista" data-id="${a.id_artista}">Ver Perfil</button>
                </div>
            </div>
        </div>
    `).join('');

    // Re-asignar eventos a los nuevos botones
    document.querySelectorAll('.btn-ir-perfil-artista').forEach(btn => {
        btn.addEventListener('click', () => {
            window.location.href = `perfil-artista.html?id=${btn.getAttribute('data-id')}`;
        });
    });
}

export function initArtistas() {
    // Listeners Inputs
    document.getElementById('filtro-nombre').addEventListener('input', filtrarArtistas);
    document.getElementById('filtro-estado').addEventListener('change', (e) => {
        const estado = e.target.value;
        const selectCiudad = document.getElementById('filtro-ciudad');
        const ciudades = estadosCiudades[estado] || [];
        
        if (ciudades.length > 0) {
            selectCiudad.style.display = 'block';
            selectCiudad.innerHTML = '<option value="">Todas las ciudades</option>' +
                ciudades.map(c => `<option value="${c}">${c}</option>`).join('');
            selectCiudad.value = '';
        } else {
            selectCiudad.style.display = 'none';
        }
        filtrarArtistas();
    });
    document.getElementById('filtro-ciudad').addEventListener('change', filtrarArtistas);

    // Vista Cuadricula / Lista
    document.getElementById('vista-lista').addEventListener('click', () => {
        document.getElementById('resultados-artistas').style.gridTemplateColumns = '1fr';
        document.getElementById('vista-lista').classList.add('active');
        document.getElementById('vista-cuadricula').classList.remove('active');
    });

    document.getElementById('vista-cuadricula').addEventListener('click', () => {
        document.getElementById('resultados-artistas').style.gridTemplateColumns = 'repeat(auto-fill, minmax(300px, 1fr))';
        document.getElementById('vista-cuadricula').classList.add('active');
        document.getElementById('vista-lista').classList.remove('active');
    });

    cargarArtistas();
}