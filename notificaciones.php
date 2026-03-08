<?php
require_once 'conexion.php';
require_once 'auth.php';

if (!estaAutenticado()) {
    responderJSON(['error' => 'No autenticado'], 401); exit;
}
$id_usuario = $_SESSION['usuario_id'];

// ── GET: listar notificaciones (no leídas primero) ────────────────
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $solo_no_leidas = isset($_GET['no_leidas']);
    $limite         = min((int)($_GET['limite'] ?? 20), 50);

    $where = $solo_no_leidas ? "AND n.leida = 0" : "";
    $stmt  = $conexion->prepare(
        "SELECT id_notificacion, tipo, mensaje, url, leida, fecha
         FROM notificaciones
         WHERE id_usuario = ? $where
         ORDER BY leida ASC, fecha DESC
         LIMIT ?"
    );
    $stmt->bind_param('ii', $id_usuario, $limite);
    $stmt->execute();
    $notifs = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
    $stmt->close();

    // Conteo de no leídas
    $stmt2 = $conexion->prepare(
        "SELECT COUNT(*) AS total FROM notificaciones WHERE id_usuario = ? AND leida = 0"
    );
    $stmt2->bind_param('i', $id_usuario);
    $stmt2->execute();
    $noLeidas = (int)$stmt2->get_result()->fetch_assoc()['total'];
    $stmt2->close();

    responderJSON(['notificaciones' => $notifs, 'no_leidas' => $noLeidas]);
    exit;
}

// ── PUT: marcar como leída(s) ─────────────────────────────────────
if ($_SERVER['REQUEST_METHOD'] === 'PUT') {
    $data = json_decode(file_get_contents('php://input'), true);

    if ($data['todas'] ?? false) {
        $stmt = $conexion->prepare(
            "UPDATE notificaciones SET leida = 1 WHERE id_usuario = ?"
        );
        $stmt->bind_param('i', $id_usuario);
    } else {
        $id = (int)($data['id_notificacion'] ?? 0);
        if (!$id) { responderJSON(['error' => 'id_notificacion requerido'], 400); exit; }
        $stmt = $conexion->prepare(
            "UPDATE notificaciones SET leida = 1 WHERE id_notificacion = ? AND id_usuario = ?"
        );
        $stmt->bind_param('ii', $id, $id_usuario);
    }
    $stmt->execute();
    $stmt->close();
    responderJSON(['exito' => true]);
    exit;
}

responderJSON(['error' => 'Método no permitido'], 405);
?>
