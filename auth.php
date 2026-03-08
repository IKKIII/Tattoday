<?php
if (session_status() !== PHP_SESSION_ACTIVE) session_start();
require_once 'conexion.php';

// === Endpoint para verificar sesión desde JS ===
if (basename($_SERVER['SCRIPT_FILENAME']) === 'auth.php' && $_SERVER['REQUEST_METHOD'] === 'GET') {
    if (isset($_SESSION['usuario_id'])) {
        responderJSON([
            'autenticado' => true,
            'rol' => $_SESSION['rol'],
            'nombre' => $_SESSION['nombre'],
            'id' => $_SESSION['usuario_id']
        ]);
    } else {
        responderJSON(['autenticado' => false], 401);
    }
    exit;
}

// === Funciones reutilizables (para otros archivos) ===
function estaAutenticado(): bool {
    return isset($_SESSION['usuario_id']);
}

function tieneRol(string $rol): bool {
    return estaAutenticado() && ($_SESSION['rol'] ?? '') === $rol;
}

function verificarSesion(): void {
    if (!estaAutenticado()) {
        responderJSON(['error' => 'No autenticado'], 401);
    }
}

function verificarRol(string $rol): void {
    verificarSesion();
    if (!tieneRol($rol)) {
        responderJSON(['error' => 'Acceso denegado'], 403);
    }
}
?>