<?php
require_once 'conexion.php';
if (session_status() !== PHP_SESSION_ACTIVE) session_start();

// Helper debug logger (temporal) - escribe información del último POST que falló
if (!function_exists('debug_posts_log')) {
    function debug_posts_log($data) {
        $f = __DIR__ . DIRECTORY_SEPARATOR . 'debug_posts_last.txt';
        $payload = "Time: " . date('c') . "\n";
        $payload .= "Session: " . json_encode($_SESSION ?? []) . "\n";
        $payload .= "Remote Addr: " . ($_SERVER['REMOTE_ADDR'] ?? 'unknown') . "\n";
        $payload .= "Request URI: " . ($_SERVER['REQUEST_URI'] ?? '') . "\n";
        $payload .= "Data: " . json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n";
        $payload .= "\n---\n";
        @file_put_contents($f, $payload, FILE_APPEND | LOCK_EX);
    }
}

// POST: crear nueva obra (upload)
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    try {
        if (!isset($_SESSION['usuario_id'])) responderJSON(['error' => 'No autenticado'], 401);
        $data = json_decode(file_get_contents('php://input'), true);
        // Log incoming request for debugging (do not leave in production)
        debug_posts_log(['incoming' => $data]);
    $imagen = $data['imagen'] ?? '';
    $descripcion = sanitizar($data['descripcion'] ?? '');
    $estilo = sanitizar($data['estilo'] ?? '');

    if (!$imagen || !$descripcion) responderJSON(['error' => 'Imagen y descripción son obligatorios'], 400);

    // Guardar imagen en uploads/posts
    $foto = null;
    if (preg_match('/^data:image\/(\w+);base64,/', $imagen, $m)) {
        $ext = strtolower($m[1]);
        $allowed = ['jpeg','jpg','png','webp','avif'];
        if (!in_array($ext, $allowed)) {
            responderJSON(['error' => 'Formato de imagen no soportado', 'formato' => $ext], 400);
        }
        $nombre = uniqid() . '.' . $ext;
        $dir = 'uploads/posts';
        if (!is_dir($dir)) mkdir($dir, 0755, true);
        $ruta = $dir . '/' . $nombre;
        $bin = base64_decode(preg_replace('/^data:image\/\w+;base64,/', '', $imagen));
        if ($bin === false) responderJSON(['error' => 'Base64 inválido'], 400);
        if (file_put_contents($ruta, $bin) === false) responderJSON(['error' => 'Error al guardar la imagen en disco'], 500);
        $foto = $ruta;
    } else {
        responderJSON(['error' => 'Imagen no enviada en formato data URI'], 400);
    }

    // Obtener id_artista (tabla artistas) a partir del usuario autenticado
    $id_usuario = $_SESSION['usuario_id'];
        $stmt = $conexion->prepare("SELECT id_artista FROM artistas WHERE id_usuario = ? LIMIT 1");
        $stmt->bind_param('i', $id_usuario);
        $stmt->execute();
        $r = $stmt->get_result();
        if (!$r || $r->num_rows === 0) responderJSON(['error' => 'Perfil de artista no encontrado'], 404);
        $row = $r->fetch_assoc();
        $id_artista = (int)$row['id_artista'];
        $stmt->close();

    $titulo = substr($descripcion, 0, 50);
        $stmt = $conexion->prepare("INSERT INTO posts (id_artista, titulo, descripcion, imagen, estilo) VALUES (?, ?, ?, ?, ?)");
        $stmt->bind_param('issss', $id_artista, $titulo, $descripcion, $foto, $estilo);
        $ok = $stmt->execute();
        $id_post = $conexion->insert_id;
        $stmt->close();
        if ($ok) responderJSON(['exito' => true, 'id_post' => $id_post, 'imagen' => $foto], 201);
        responderJSON(['error' => 'No se pudo guardar post'], 500);
    } catch (mysqli_sql_exception $mse) {
        responderJSON(['error' => 'SQL Error: ' . $mse->getMessage()], 500);
    } catch (Exception $e) {
        responderJSON(['error' => 'Error interno: ' . $e->getMessage()], 500);
    }
}

// GET: listar posts
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    try {
        $mis = isset($_GET['mis']) && $_GET['mis'] == '1';
        $artista_id = isset($_GET['artista']) ? intval($_GET['artista']) : 0;
        if ($mis) {
            if (!isset($_SESSION['usuario_id'])) responderJSON([], 200);
            $id_usuario = $_SESSION['usuario_id'];
            $stmt = $conexion->prepare(
                "SELECT p.id_post, p.titulo, p.descripcion, p.imagen, p.fecha_publicacion, p.num_likes, p.id_artista,
                    e.id_estilo AS estilo_id,
                    COALESCE(e.nombre, CAST(p.estilo AS CHAR)) AS estilo_nombre,
                    u.id_usuario AS id_usuario_artista, u.nombre AS artista_nombre,
                    COUNT(DISTINCT c.id_comentario) AS num_comentarios
                 FROM posts p
                 JOIN artistas a ON p.id_artista = a.id_artista
                 JOIN usuarios u ON a.id_usuario = u.id_usuario
                 LEFT JOIN estilos e ON p.estilo = e.id_estilo
                 LEFT JOIN comentarios c ON p.id_post = c.id_post
                 WHERE a.id_usuario = ?
                 GROUP BY p.id_post
                 ORDER BY p.fecha_publicacion DESC"
            );
            $stmt->bind_param('i', $id_usuario);
        } elseif ($artista_id > 0) {
            // Posts de un artista específico por su id_artista (para perfil público)
            $stmt = $conexion->prepare(
                "SELECT p.id_post, p.titulo, p.descripcion, p.imagen, p.fecha_publicacion, p.num_likes, p.id_artista,
                    e.id_estilo AS estilo_id,
                    COALESCE(e.nombre, CAST(p.estilo AS CHAR)) AS estilo_nombre,
                    u.id_usuario AS id_usuario_artista, u.nombre AS artista_nombre,
                    COUNT(DISTINCT c.id_comentario) AS num_comentarios
                 FROM posts p
                 JOIN artistas a ON p.id_artista = a.id_artista
                 JOIN usuarios u ON a.id_usuario = u.id_usuario
                 LEFT JOIN estilos e ON p.estilo = e.id_estilo
                 LEFT JOIN comentarios c ON p.id_post = c.id_post
                 WHERE a.id_artista = ?
                 GROUP BY p.id_post
                 ORDER BY p.fecha_publicacion DESC"
            );
            $stmt->bind_param('i', $artista_id);
        } else {
            $stmt = $conexion->prepare(
                "SELECT p.id_post, p.titulo, p.descripcion, p.imagen, p.fecha_publicacion, p.num_likes, p.id_artista,
                    e.id_estilo AS estilo_id,
                    COALESCE(e.nombre, CAST(p.estilo AS CHAR)) AS estilo_nombre,
                    u.id_usuario AS id_usuario_artista, u.nombre AS artista_nombre,
                    COUNT(DISTINCT c.id_comentario) AS num_comentarios
                 FROM posts p
                 JOIN artistas a ON p.id_artista = a.id_artista
                 JOIN usuarios u ON a.id_usuario = u.id_usuario
                 LEFT JOIN estilos e ON p.estilo = e.id_estilo
                 LEFT JOIN comentarios c ON p.id_post = c.id_post
                 GROUP BY p.id_post
                 ORDER BY p.fecha_publicacion DESC"
            );
        }
        $stmt->execute();
        $res = $stmt->get_result();
        $posts = [];
        while ($row = $res->fetch_assoc()) {
            $posts[] = $row;
        }
        $stmt->close();
        responderJSON($posts);
    } catch (mysqli_sql_exception $mse) {
        responderJSON(['error' => 'SQL Error: ' . $mse->getMessage()], 500);
    } catch (Exception $e) {
        responderJSON(['error' => 'Error interno: ' . $e->getMessage()], 500);
    }
}

// DELETE: eliminar post
if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
    try {
        if (!isset($_SESSION['usuario_id'])) responderJSON(['error' => 'No autenticado'], 401);
        $data = json_decode(file_get_contents('php://input'), true);
        $id_post = $data['id_post'] ?? null;
        if (!$id_post) responderJSON(['error' => 'id_post requerido'], 400);
        $id_usuario = $_SESSION['usuario_id'];

        // Verificar que el post pertenece al artista autenticado
        $stmt = $conexion->prepare(
            "SELECT p.id_post, p.imagen, p.id_artista FROM posts p
             JOIN artistas a ON p.id_artista = a.id_artista
             WHERE p.id_post = ? AND a.id_usuario = ?"
        );
        $stmt->bind_param('ii', $id_post, $id_usuario);
        $stmt->execute();
        $res = $stmt->get_result();
        if (!$res || $res->num_rows === 0) responderJSON(['error' => 'Post no encontrado o sin permisos'], 404);
        $post = $res->fetch_assoc();
        $stmt->close();
        
        // Eliminar archivo de imagen si existe
        if ($post['imagen'] && file_exists($post['imagen'])) {
            @unlink($post['imagen']);
        }
        
        // Eliminar post (cascada elimina likes y comentarios)
        $stmt = $conexion->prepare("DELETE FROM posts WHERE id_post = ? AND id_artista = ?");
        $stmt->bind_param('ii', $id_post, $post['id_artista']);
        if ($stmt->execute() && $stmt->affected_rows > 0) {
            $stmt->close();
            responderJSON(['exito' => true, 'mensaje' => 'Post eliminado correctamente']);
        }
        $stmt->close();
        responderJSON(['error' => 'No se pudo eliminar el post'], 500);
    } catch (mysqli_sql_exception $mse) {
        responderJSON(['error' => 'SQL Error: ' . $mse->getMessage()], 500);
    } catch (Exception $e) {
        responderJSON(['error' => 'Error interno: ' . $e->getMessage()], 500);
    }
}
// Other methods: not allowed (si llegamos aquí, el método no fue atendido)
responderJSON(['error' => 'Método no permitido'], 405);
?>