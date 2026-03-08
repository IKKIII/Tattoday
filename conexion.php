<?php
// conexion.php - Conexión a MySQL Server 9.3.0
$usuario = "root";
$password = "Osuna117";
$servidor = "127.0.0.1";
$puerto = 3306;
$baseDeDatos = "TattooDay";

// Usa constructor con puerto explícito
$conexion = new mysqli($servidor, $usuario, $password, $baseDeDatos, $puerto);

if ($conexion->connect_error) {
    http_response_code(500);
    die(json_encode([
        'error' => 'Error de conexión a MySQL',
        'detalle' => $conexion->connect_error,
        'servidor' => $servidor,
        'puerto' => $puerto
    ]));
}

$conexion->set_charset("utf8mb4");

if (!function_exists('responderJSON')) {
    function responderJSON(array $data, int $codigo = 200): void {
        http_response_code($codigo);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }
}

if (!function_exists('sanitizar')) {
    function sanitizar(string $input): string {
        return trim(htmlspecialchars($input, ENT_QUOTES, 'UTF-8'));
    }
}
?>

