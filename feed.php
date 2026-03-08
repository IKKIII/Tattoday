<?php
require_once 'conexion.php';

if (session_status() !== PHP_SESSION_ACTIVE) session_start();

try {
    $metodo = $_SERVER['REQUEST_METHOD'];
    $tipo_feed = sanitizar($_GET['tipo'] ?? 'reciente');  // reciente, trending, favoritos
    $estilo_filtro = sanitizar($_GET['estilo'] ?? '');
    $limite = intval($_GET['limit'] ?? 20);
    $offset = intval($_GET['offset'] ?? 0);

    if ($metodo === 'GET') {
        // Construir query base
        $sql = "
            SELECT 
                p.id_post, 
                p.id_artista, 
                p.titulo, 
                p.imagen, 
                p.descripcion, 
                p.fecha_publicacion,
                p.estilo,
                e.id_estilo AS estilo_id,
                COALESCE(e.nombre, CAST(p.estilo AS CHAR)) AS estilo_nombre,
                p.num_likes,
                p.num_comentarios,
                u.nombre AS artista_nombre, 
                u.foto_perfil,
                a.rating_promedio,
                COALESCE(p.num_likes, 0) as likes_actuales
            FROM posts p
            JOIN artistas a ON p.id_artista = a.id_artista
            JOIN usuarios u ON a.id_usuario = u.id_usuario
            LEFT JOIN estilos e ON p.estilo = e.id_estilo
            WHERE 1=1
        ";

        $params = [];
        $tipos = '';

        // Filtro por estilo: puede llegar como nombre (ej: Realismo) o como id
        if ($estilo_filtro) {
            if (is_numeric($estilo_filtro)) {
                $sql .= " AND p.estilo = ?";
                $params[] = intval($estilo_filtro);
                $tipos .= 'i';
            } else {
                // comparar por nombre en la tabla estilos
                $sql .= " AND e.nombre = ?";
                $params[] = $estilo_filtro;
                $tipos .= 's';
            }
        }

        // Si es cliente autenticado y pide favoritos, solo mostrar de artistas favoritos
        if ($tipo_feed === 'favoritos' && isset($_SESSION['usuario_id'])) {
            $id_usuario = $_SESSION['usuario_id'];
            $sql .= " AND a.id_artista IN (
                SELECT id_artista FROM favoritos WHERE id_usuario = ? AND id_artista IS NOT NULL
            )";
            $params[] = $id_usuario;
            $tipos .= 'i';
        }

        // Ordenar según tipo
        if ($tipo_feed === 'trending') {
            // Trending: posts con más likes en últimos 7 días
            $sql .= " AND p.fecha_publicacion >= DATE_SUB(NOW(), INTERVAL 7 DAY)";
            $sql .= " ORDER BY p.num_likes DESC, p.fecha_publicacion DESC";
        } else {
            // Reciente (default) y Favoritos
            $sql .= " ORDER BY p.fecha_publicacion DESC";
        }

        $sql .= " LIMIT ? OFFSET ?";
        $params[] = $limite;
        $params[] = $offset;
        $tipos .= 'ii';

        // Ejecutar query
        $stmt = $conexion->prepare($sql);
        if (!$stmt) {
            responderJSON(['error' => 'Error en prepare', 'detalle' => $conexion->error], 500);
        }
        
        if ($tipos) {
            $stmt->bind_param($tipos, ...$params);
        }
        
        if (!$stmt->execute()) {
            responderJSON(['error' => 'Error en execute', 'detalle' => $stmt->error], 500);
        }
        
        $result = $stmt->get_result();

        $posts = [];
        while ($row = $result->fetch_assoc()) {
            // Si el usuario está autenticado, añadir si ya dio like
            if (isset($_SESSION['usuario_id'])) {
                $id_usuario = $_SESSION['usuario_id'];
                $stmt_like = $conexion->prepare("
                    SELECT id_like FROM likes WHERE id_post = ? AND id_usuario = ?
                ");
                if ($stmt_like) {
                    $stmt_like->bind_param("ii", $row['id_post'], $id_usuario);
                    $stmt_like->execute();
                    $row['ya_dio_like'] = $stmt_like->get_result()->fetch_assoc() ? true : false;
                    $stmt_like->close();
                } else {
                    $row['ya_dio_like'] = false;
                }
            } else {
                $row['ya_dio_like'] = false;
            }
            
            $posts[] = $row;
        }
        $stmt->close();

        responderJSON($posts);

    } else {
        responderJSON(['error' => 'Método no permitido'], 405);
    }
} catch (Exception $e) {
    responderJSON(['error' => 'Exception', 'detalle' => $e->getMessage()], 500);
}
?>
