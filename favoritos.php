<?php
require_once 'conexion.php';
require_once 'auth.php';

// === GET: consultar estado de favorito ===
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $id_artista = (int)($_GET['artista'] ?? 0);
    if ($id_artista <= 0) {
        responderJSON(['error' => 'ID de artista inválido'], 400);
        exit;
    }
    if (!isset($_SESSION['usuario_id'])) {
        responderJSON(['estado' => false]);
        exit;
    }
    $id_usuario = $_SESSION['usuario_id'];
    $stmt = $conexion->prepare("SELECT 1 FROM favoritos WHERE id_usuario = ? AND id_artista = ? LIMIT 1");
    $stmt->bind_param("ii", $id_usuario, $id_artista);
    $stmt->execute();
    $existe = $stmt->get_result()->num_rows > 0;
    $stmt->close();
    responderJSON(['estado' => $existe]);
    exit;
}

// === POST: toggle favorito — solo clientes ===
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!isset($_SESSION['usuario_id'])) {
        responderJSON(['error' => 'No autenticado'], 401);
        exit;
    }
    // Solo usuarios con rol 'cliente' pueden marcar favoritos
    if (($_SESSION['rol'] ?? '') !== 'cliente') {
        responderJSON(['error' => 'Solo los usuarios pueden marcar favoritos'], 403);
        exit;
    }

    $data       = json_decode(file_get_contents('php://input'), true);
    $id_artista = (int)($data['id_artista'] ?? 0);
    if ($id_artista <= 0) {
        responderJSON(['error' => 'ID de artista inválido'], 400);
        exit;
    }

    // Verificar que el artista exista
    $stmt = $conexion->prepare("SELECT id_artista FROM artistas WHERE id_artista = ? LIMIT 1");
    $stmt->bind_param("i", $id_artista);
    $stmt->execute();
    if ($stmt->get_result()->num_rows === 0) {
        responderJSON(['error' => 'Artista no encontrado'], 404);
        exit;
    }
    $stmt->close();

    $id_usuario = $_SESSION['usuario_id'];

    // Toggle: si existe lo elimina, si no existe lo crea
    $stmt = $conexion->prepare("SELECT id_favorito FROM favoritos WHERE id_usuario = ? AND id_artista = ? LIMIT 1");
    $stmt->bind_param("ii", $id_usuario, $id_artista);
    $stmt->execute();
    $fila = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if ($fila) {
        $stmt = $conexion->prepare("DELETE FROM favoritos WHERE id_favorito = ?");
        $stmt->bind_param("i", $fila['id_favorito']);
        $stmt->execute();
        $stmt->close();
        responderJSON(['exito' => true, 'estado' => false, 'mensaje' => 'Eliminado de favoritos']);
    } else {
        $stmt = $conexion->prepare("INSERT INTO favoritos (id_usuario, id_artista) VALUES (?, ?)");
        $stmt->bind_param("ii", $id_usuario, $id_artista);
        $ok = $stmt->execute();
        $stmt->close();
        if ($ok) {
            responderJSON(['exito' => true, 'estado' => true, 'mensaje' => 'Agregado a favoritos']);
        } else {
            responderJSON(['error' => 'No se pudo agregar a favoritos'], 500);
        }
    }
    exit;
}

responderJSON(['error' => 'Método no permitido'], 405);
?>
