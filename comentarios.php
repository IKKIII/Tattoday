<?php
require_once 'conexion.php';
require_once 'auth.php';

// === GET: Listar comentarios de un post ===
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $id_post = (int)($_GET['post'] ?? 0);
    if (!$id_post) {
        responderJSON(['error' => 'ID de post inválido'], 400);
        exit;
    }

    $stmt = $conexion->prepare("
        SELECT c.id_comentario, c.id_usuario, c.contenido, c.fecha, u.nombre, u.foto_perfil
        FROM comentarios c
        JOIN usuarios u ON c.id_usuario = u.id_usuario
        WHERE c.id_post = ?
        ORDER BY c.fecha DESC
    ");
    $stmt->bind_param("i", $id_post);
    $stmt->execute();
    $result = $stmt->get_result();
    
    $comentarios = [];
    while ($row = $result->fetch_assoc()) {
        $comentarios[] = $row;
    }
    $stmt->close();

    responderJSON($comentarios);
}

// === POST: Crear comentario ===
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verificarSesion();
    
    $data = json_decode(file_get_contents('php://input'), true);
    $id_post = (int)($data['id_post'] ?? 0);
    $contenido = sanitizar($data['contenido'] ?? '');

    if (!$id_post || !$contenido) {
        responderJSON(['error' => 'ID de post y contenido son obligatorios'], 400);
        exit;
    }

    // Verificar que el post exista
    $stmt = $conexion->prepare("SELECT id_post FROM posts WHERE id_post = ?");
    $stmt->bind_param("i", $id_post);
    $stmt->execute();
    if ($stmt->get_result()->num_rows === 0) {
        responderJSON(['error' => 'Post no encontrado'], 404);
        exit;
    }
    $stmt->close();

    // Insertar comentario
    $id_usuario = $_SESSION['usuario_id'];
    $stmt = $conexion->prepare("
        INSERT INTO comentarios (id_post, id_usuario, contenido)
        VALUES (?, ?, ?)
    ");
    $stmt->bind_param("iis", $id_post, $id_usuario, $contenido);
    $stmt->execute();
    $id_comentario = $conexion->insert_id;
    $stmt->close();

    responderJSON([
        'exito' => true,
        'id_comentario' => $id_comentario,
        'mensaje' => 'Comentario creado exitosamente'
    ], 201);
}

// === DELETE: Eliminar comentario (solo autor o admin) ===
if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
    verificarSesion();
    
    $data = json_decode(file_get_contents('php://input'), true);
    $id_comentario = (int)($data['id_comentario'] ?? 0);

    if (!$id_comentario) {
        responderJSON(['error' => 'ID de comentario inválido'], 400);
        exit;
    }

    $id_usuario = $_SESSION['usuario_id'];
    
    // Verificar que el usuario sea el autor
    $stmt = $conexion->prepare("
        SELECT id_usuario FROM comentarios WHERE id_comentario = ?
    ");
    $stmt->bind_param("i", $id_comentario);
    $stmt->execute();
    $comentario = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$comentario) {
        responderJSON(['error' => 'Comentario no encontrado'], 404);
        exit;
    }

    if ($comentario['id_usuario'] != $id_usuario) {
        responderJSON(['error' => 'No tienes permiso para eliminar este comentario'], 403);
        exit;
    }

    // Eliminar comentario
    $stmt = $conexion->prepare("DELETE FROM comentarios WHERE id_comentario = ?");
    $stmt->bind_param("i", $id_comentario);
    $stmt->execute();
    $stmt->close();

    responderJSON(['exito' => true, 'mensaje' => 'Comentario eliminado']);
}

// === PUT: Editar comentario (solo autor) ===
if ($_SERVER['REQUEST_METHOD'] === 'PUT') {
    verificarSesion();
    
    $data = json_decode(file_get_contents('php://input'), true);
    $id_comentario = (int)($data['id_comentario'] ?? 0);
    $contenido = sanitizar($data['contenido'] ?? '');

    if (!$id_comentario || !$contenido) {
        responderJSON(['error' => 'ID de comentario y contenido son obligatorios'], 400);
        exit;
    }

    $id_usuario = $_SESSION['usuario_id'];
    
    // Verificar que el usuario sea el autor
    $stmt = $conexion->prepare("
        SELECT id_usuario FROM comentarios WHERE id_comentario = ?
    ");
    $stmt->bind_param("i", $id_comentario);
    $stmt->execute();
    $comentario = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$comentario) {
        responderJSON(['error' => 'Comentario no encontrado'], 404);
        exit;
    }

    if ($comentario['id_usuario'] != $id_usuario) {
        responderJSON(['error' => 'No tienes permiso para editar este comentario'], 403);
        exit;
    }

    // Actualizar comentario
    $stmt = $conexion->prepare("
        UPDATE comentarios 
        SET contenido = ?
        WHERE id_comentario = ?
    ");
    $stmt->bind_param("si", $contenido, $id_comentario);
    $stmt->execute();
    $stmt->close();

    responderJSON(['exito' => true, 'mensaje' => 'Comentario actualizado']);
}
?>
