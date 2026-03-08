<?php
require_once 'conexion.php';
require_once 'auth.php';
if (!estaAutenticado()) {
    responderJSON(['error' => 'No autenticado'], 401);
}

$id_usuario = $_SESSION['usuario_id'];
$metodo = $_SERVER['REQUEST_METHOD'];

if ($metodo === 'POST') {
    // Dar like a un post
    $data = json_decode(file_get_contents('php://input'), true);
    $id_post = intval($data['id_post'] ?? 0);

    if (!$id_post) {
        responderJSON(['error' => 'ID de post inválido'], 400);
    }

    // Verificar que el post existe
    $stmt = $conexion->prepare("SELECT id_post FROM posts WHERE id_post = ?");
    $stmt->bind_param("i", $id_post);
    $stmt->execute();
    if (!$stmt->get_result()->fetch_assoc()) {
        responderJSON(['error' => 'Post no encontrado'], 404);
    }
    $stmt->close();

    // Insertar like (si ya existe, será ignorado por la UNIQUE KEY)
    $stmt = $conexion->prepare("
        INSERT INTO likes (id_post, id_usuario) 
        VALUES (?, ?) 
        ON DUPLICATE KEY UPDATE fecha_like = CURRENT_TIMESTAMP
    ");
    $stmt->bind_param("ii", $id_post, $id_usuario);
    if ($stmt->execute()) {
        // Actualizar contador en posts
        $stmt2 = $conexion->prepare("
            UPDATE posts SET num_likes = (SELECT COUNT(*) FROM likes WHERE id_post = ?) 
            WHERE id_post = ?
        ");
        $stmt2->bind_param("ii", $id_post, $id_post);
        $stmt2->execute();
        $stmt2->close();

        responderJSON(['exito' => true, 'id_post' => $id_post], 201);
    } else {
        responderJSON(['error' => 'Error al dar like'], 500);
    }
    $stmt->close();

} elseif ($metodo === 'DELETE') {
    // Quitar like
    $id_post = intval($_GET['id_post'] ?? 0);

    if (!$id_post) {
        responderJSON(['error' => 'ID de post inválido'], 400);
    }

    $stmt = $conexion->prepare("DELETE FROM likes WHERE id_post = ? AND id_usuario = ?");
    $stmt->bind_param("ii", $id_post, $id_usuario);
    if ($stmt->execute()) {
        // Actualizar contador en posts
        $stmt2 = $conexion->prepare("
            UPDATE posts SET num_likes = (SELECT COUNT(*) FROM likes WHERE id_post = ?) 
            WHERE id_post = ?
        ");
        $stmt2->bind_param("ii", $id_post, $id_post);
        $stmt2->execute();
        $stmt2->close();

        responderJSON(['exito' => true, 'id_post' => $id_post]);
    } else {
        responderJSON(['error' => 'Error al quitar like'], 500);
    }
    $stmt->close();

} elseif ($metodo === 'GET') {
    // Obtener información de likes de un post
    $id_post = intval($_GET['id_post'] ?? 0);

    if (!$id_post) {
        responderJSON(['error' => 'ID de post inválido'], 400);
    }

    // Obtener numero total de likes
    $stmt = $conexion->prepare("
        SELECT COUNT(*) as num_likes FROM likes WHERE id_post = ?
    ");
    $stmt->bind_param("i", $id_post);
    $stmt->execute();
    $resultado = $stmt->get_result()->fetch_assoc();
    $num_likes = $resultado['num_likes'] ?? 0;
    $stmt->close();

    // Verificar si el usuario actual ha dado like
    $stmt = $conexion->prepare("
        SELECT id_like FROM likes WHERE id_post = ? AND id_usuario = ?
    ");
    $stmt->bind_param("ii", $id_post, $id_usuario);
    $stmt->execute();
    $ya_dio_like = $stmt->get_result()->fetch_assoc() ? true : false;
    $stmt->close();

    // Obtener listado de usuarios que dieron like (primeros 5)
    $stmt = $conexion->prepare("
        SELECT u.id_usuario, u.nombre, u.foto_perfil 
        FROM likes l
        JOIN usuarios u ON l.id_usuario = u.id_usuario
        WHERE l.id_post = ?
        ORDER BY l.fecha_like DESC
        LIMIT 5
    ");
    $stmt->bind_param("i", $id_post);
    $stmt->execute();
    $result = $stmt->get_result();
    $usuarios_like = [];
    while ($row = $result->fetch_assoc()) {
        $usuarios_like[] = $row;
    }
    $stmt->close();

    responderJSON([
        'num_likes' => $num_likes,
        'ya_dio_like' => $ya_dio_like,
        'usuarios_like' => $usuarios_like
    ]);

} else {
    responderJSON(['error' => 'Método no permitido'], 405);
}
?>
