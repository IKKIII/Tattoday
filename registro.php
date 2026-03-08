<?php
// registro.php — Registro de usuario/artista
require_once 'conexion.php';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    // Map incoming legacy fields to current schema: 'correo'->email, 'contrasena'->password, 'tipo'->rol
    $data = json_decode(file_get_contents('php://input'), true);
    $rol = trim($data['tipo'] ?? '');
    if (!in_array($rol, ['cliente', 'artista'])) {
        responderJSON(['error' => 'Tipo inválido'], 400);
    }

    $email = trim($data['correo'] ?? '');
    if (!$email || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        responderJSON(['error' => 'Correo inválido'], 400);
    }

    $password = $data['contrasena'] ?? '';
    if (!$password || strlen($password) < 6) {
        responderJSON(['error' => 'Contraseña debe tener ≥6 caracteres'], 400);
    }

    try {
        $conexion->begin_transaction();

        // Insertar en usuarios
        $hash      = password_hash($password, PASSWORD_DEFAULT);
        $telefono  = trim($data['telefono']  ?? '') ?: null;
        $instagram = trim($data['instagram'] ?? '') ?: null;
        $nombre    = trim($data['nombre']    ?? 'Usuario');
        // ubicacion = "Ciudad, Estado" — usado por el buscador
        $estado    = trim($data['estado'] ?? '');
        $ciudad    = trim($data['ciudad'] ?? '');
        $ubicacion = $ciudad && $estado ? "$ciudad, $estado" : ($estado ?: null);

        $stmt = $conexion->prepare("INSERT INTO usuarios (nombre, email, password, rol, telefono, instagram, ubicacion) VALUES (?, ?, ?, ?, ?, ?, ?)");
        $stmt->bind_param("sssssss", $nombre, $email, $hash, $rol, $telefono, $instagram, $ubicacion);
        $stmt->execute();
        $id_usuario = $conexion->insert_id;
        $stmt->close();

        // Si es artista, crear perfil en tabla artistas
        if ($rol === 'artista') {
            $nombre_estudio    = trim($data['nombre_estudio'] ?? '');
            $calle             = trim($data['calle'] ?? '');
            $direccion_estudio = $calle ?: ($nombre_estudio ?: null);
            $biografia         = $data['biografia'] ?? '';
            $stmt = $conexion->prepare("INSERT INTO artistas (id_usuario, nombre_estudio, direccion_estudio, biografia) VALUES (?, ?, ?, ?)");
            $stmt->bind_param("isss", $id_usuario, $nombre_estudio, $direccion_estudio, $biografia);
            $stmt->execute();
            $stmt->close();
        }

        $conexion->commit();
        responderJSON([
            'exito' => true,
            'mensaje' => 'Registro exitoso',
            'id' => $id_usuario,
            'rol' => $rol
        ], 201);

    } catch (Exception $e) {
        $conexion->rollback();
        error_log("Error en registro: " . $e->getMessage());
        responderJSON([
            'error' => 'Error interno',
            'detalle' => $e->getMessage()
        ], 500);
    }
} else {
    responderJSON(['error' => 'Método no permitido'], 405);
}
?>