<?php
require_once 'conexion.php';
require_once 'auth.php';

// Solo usuarios autenticados
if (!estaAutenticado()) {
    responderJSON(['error' => 'No autenticado'], 401); exit;
}
$id_usuario = $_SESSION['usuario_id'];

// ── GET: listar álbumes del usuario (o posts de un álbum) ─────────
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $id_album = (int)($_GET['id'] ?? 0);

    if ($id_album > 0) {
        // Posts dentro de un álbum
        $stmt = $conexion->prepare(
            "SELECT p.id_post, p.titulo, p.imagen, p.fecha_publicacion,
                    u.nombre AS artista_nombre
             FROM album_posts ap
             JOIN posts p ON ap.id_post = p.id_post
             JOIN artistas a ON p.id_artista = a.id_artista
             JOIN usuarios u ON a.id_usuario = u.id_usuario
             WHERE ap.id_album = ?
             ORDER BY ap.fecha_agregado DESC"
        );
        $stmt->bind_param('i', $id_album);
        $stmt->execute();
        $posts = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
        $stmt->close();
        responderJSON($posts);
    } else {
        // Álbumes del usuario
        $stmt = $conexion->prepare(
            "SELECT al.*, COUNT(ap.id_post) AS total_posts
             FROM albums al
             LEFT JOIN album_posts ap ON al.id_album = ap.id_album
             WHERE al.id_usuario = ?
             GROUP BY al.id_album
             ORDER BY al.fecha_creacion DESC"
        );
        $stmt->bind_param('i', $id_usuario);
        $stmt->execute();
        $albums = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
        $stmt->close();
        responderJSON($albums);
    }
    exit;
}

// ── POST: crear álbum o agregar post a álbum ──────────────────────
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $data = json_decode(file_get_contents('php://input'), true);

    // Agregar post a álbum existente
    if (isset($data['id_album'], $data['id_post'])) {
        $id_album = (int)$data['id_album'];
        $id_post  = (int)$data['id_post'];

        // Verificar que el álbum pertenece al usuario
        $stmt = $conexion->prepare("SELECT id_album FROM albums WHERE id_album = ? AND id_usuario = ?");
        $stmt->bind_param('ii', $id_album, $id_usuario);
        $stmt->execute();
        if ($stmt->get_result()->num_rows === 0) {
            responderJSON(['error' => 'Álbum no encontrado'], 404); exit;
        }
        $stmt->close();

        $stmt = $conexion->prepare(
            "INSERT IGNORE INTO album_posts (id_album, id_post) VALUES (?, ?)"
        );
        $stmt->bind_param('ii', $id_album, $id_post);
        $stmt->execute();
        $stmt->close();
        responderJSON(['exito' => true, 'mensaje' => 'Post agregado al álbum']);
        exit;
    }

    // Crear nuevo álbum
    $nombre      = sanitizar($data['nombre']      ?? '');
    $descripcion = sanitizar($data['descripcion'] ?? '');
    $privacidad  = in_array($data['privacidad'] ?? '', ['publico','privado'])
                   ? $data['privacidad'] : 'privado';

    if (!$nombre) { responderJSON(['error' => 'El nombre es obligatorio'], 400); exit; }

    $stmt = $conexion->prepare(
        "INSERT INTO albums (id_usuario, nombre, descripcion, privacidad) VALUES (?, ?, ?, ?)"
    );
    $stmt->bind_param('isss', $id_usuario, $nombre, $descripcion, $privacidad);
    $stmt->execute();
    $id = $conexion->insert_id;
    $stmt->close();
    responderJSON(['exito' => true, 'id_album' => $id], 201);
    exit;
}

// ── DELETE: eliminar álbum o quitar post de álbum ─────────────────
if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
    $data     = json_decode(file_get_contents('php://input'), true);
    $id_album = (int)($data['id_album'] ?? 0);
    $id_post  = (int)($data['id_post']  ?? 0);

    if ($id_post > 0 && $id_album > 0) {
        // Quitar post del álbum
        $stmt = $conexion->prepare(
            "DELETE ap FROM album_posts ap
             JOIN albums al ON ap.id_album = al.id_album
             WHERE ap.id_album = ? AND ap.id_post = ? AND al.id_usuario = ?"
        );
        $stmt->bind_param('iii', $id_album, $id_post, $id_usuario);
        $stmt->execute();
        $stmt->close();
        responderJSON(['exito' => true]);
    } elseif ($id_album > 0) {
        // Eliminar álbum completo
        $stmt = $conexion->prepare("DELETE FROM albums WHERE id_album = ? AND id_usuario = ?");
        $stmt->bind_param('ii', $id_album, $id_usuario);
        $stmt->execute();
        $stmt->close();
        responderJSON(['exito' => true]);
    } else {
        responderJSON(['error' => 'id_album requerido'], 400);
    }
    exit;
}

responderJSON(['error' => 'Método no permitido'], 405);
?>
