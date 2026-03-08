<?php
if (session_status() !== PHP_SESSION_ACTIVE) session_start();
require_once 'conexion.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    responderJSON(['error' => 'Método no permitido'], 405);
    exit;
}

$data       = json_decode(file_get_contents('php://input'), true);
$correo     = trim($data['correo']     ?? '');
$contrasena = trim($data['contrasena'] ?? '');

if (!$correo || !$contrasena) {
    responderJSON(['error' => 'Correo y contraseña son obligatorios'], 400);
    exit;
}

// Mensaje genérico: no revelar si el correo existe o no (seguridad)
$stmt = $conexion->prepare("SELECT id_usuario, rol, nombre, password FROM usuarios WHERE email = ? AND estado = 1 LIMIT 1");
$stmt->bind_param("s", $correo);
$stmt->execute();
$usuario = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$usuario || !password_verify($contrasena, $usuario['password'])) {
    responderJSON(['error' => 'Credenciales incorrectas'], 401);
    exit;
}

// Prevenir session fixation
session_regenerate_id(true);

$_SESSION['usuario_id'] = $usuario['id_usuario'];
$_SESSION['rol']        = $usuario['rol'];
$_SESSION['nombre']     = $usuario['nombre'];

// Registrar última conexión
$stmt = $conexion->prepare("UPDATE usuarios SET ultima_conexion = NOW() WHERE id_usuario = ?");
$stmt->bind_param("i", $usuario['id_usuario']);
$stmt->execute();
$stmt->close();

responderJSON([
    'exito'  => true,
    'rol'    => $usuario['rol'],
    'nombre' => $usuario['nombre'],
    'id'     => $usuario['id_usuario']
]);
?>
