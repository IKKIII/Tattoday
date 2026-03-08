<?php
require_once 'conexion.php';
// Asegurar que la sesión esté iniciada antes de usar $_SESSION
if (session_status() !== PHP_SESSION_ACTIVE) {
    session_start();
}

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    responderJSON(['error' => 'Método no permitido'], 405);
}

try {
    $nombre = sanitizar($_GET['nombre'] ?? '');
    $ubicacion = sanitizar($_GET['ubicacion'] ?? '');
    $estilo = sanitizar($_GET['estilo'] ?? '');
    $soloFavoritos = $_GET['favoritos'] ?? null;

    // Consulta simplificada pero completa
    $sql = "SELECT u.id_usuario, u.nombre, u.foto_perfil, u.telefono,
                   a.id_artista, a.nombre_estudio, a.direccion_estudio,
                   GROUP_CONCAT(e.nombre SEPARATOR ', ') AS estilos
            FROM usuarios u
            INNER JOIN artistas a ON u.id_usuario = a.id_usuario
            LEFT JOIN artista_estilos ae ON a.id_artista = ae.id_artista
            LEFT JOIN estilos e ON ae.id_estilo = e.id_estilo
            WHERE u.rol = 'artista'";

    $params = [];
    $tipos = '';

    if ($nombre) {
        $sql .= " AND u.nombre LIKE ?";
        $params[] = "%{$nombre}%";
        $tipos .= 's';
    }
    if ($ubicacion) {
        // Filtrar por ciudad/estado/provincia dentro de México
        $sql .= " AND a.direccion_estudio LIKE ?";
        $params[] = "%{$ubicacion}%";
        $tipos .= 's';
        // Asegurar que la búsqueda se limite a México (si no hay columna de país estructurada, comprobamos cadena)
        $sql .= " AND (a.direccion_estudio LIKE '%Mexico%' OR u.ubicacion LIKE '%Mexico%')";
    }
    if ($estilo) {
        $sql .= " AND e.nombre = ?";
        $params[] = $estilo;
        $tipos .= 's';
    }

    // Si se pide solo favoritos y hay sesión, filtrar
    if ($soloFavoritos && isset($_SESSION['usuario_id'])) {
        $sql .= " AND a.id_artista IN (SELECT id_artista FROM favoritos WHERE id_usuario = ? AND id_artista IS NOT NULL)";
        $params[] = $_SESSION['usuario_id'];
        $tipos .= 'i';
    }

    $sql .= " GROUP BY a.id_artista, u.id_usuario, u.nombre, u.foto_perfil, u.telefono, a.nombre_estudio, a.direccion_estudio ORDER BY u.nombre";

    $stmt = $conexion->prepare($sql);
    if (!$stmt) {
        responderJSON(['error' => 'Error en prepare', 'detalle' => $conexion->error], 500);
    }
    
    if ($params) {
        $stmt->bind_param($tipos, ...$params);
    }
    
    if (!$stmt->execute()) {
        responderJSON(['error' => 'Error al ejecutar', 'detalle' => $stmt->error], 500);
    }
    
    $result = $stmt->get_result();
    $artistas = [];
    while ($row = $result->fetch_assoc()) {
        $artistas[] = $row;
    }
    $stmt->close();

    responderJSON($artistas);
} catch (Exception $e) {
    responderJSON(['error' => 'Exception', 'detalle' => $e->getMessage()], 500);
}
?>