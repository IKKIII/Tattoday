<?php
require_once 'conexion.php';
if (session_status() !== PHP_SESSION_ACTIVE) session_start();

// === GET: Cargar perfil (propio o público) ===
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $id_solicitado = intval($_GET['id'] ?? 0);
    
    if ($id_solicitado > 0) {
        // Perfil público - cargando por id_artista
        try {
            // Detectar si la columna 'instagram' existe en la tabla usuarios
            $hasInstagramCol = false;
            $col = $conexion->query("SHOW COLUMNS FROM usuarios LIKE 'instagram'");
            if ($col && $col->num_rows > 0) $hasInstagramCol = true;

            $selectExtras = "u.telefono";
            if ($hasInstagramCol) $selectExtras .= ", u.instagram";

            $stmtSql = "
                SELECT a.id_artista, u.id_usuario, u.nombre, u.foto_perfil, u.rol,
                       a.nombre_estudio, a.direccion_estudio, a.rating_promedio,
                       " . $selectExtras . ",
                       a.biografia AS descripcion,
                       GROUP_CONCAT(e.nombre ORDER BY e.nombre) AS estilos
                FROM artistas a
                JOIN usuarios u ON a.id_usuario = u.id_usuario
                LEFT JOIN artista_estilos ae ON a.id_artista = ae.id_artista
                LEFT JOIN estilos e ON ae.id_estilo = e.id_estilo
                WHERE a.id_artista = ?
                GROUP BY a.id_artista, u.id_usuario, u.nombre, u.foto_perfil, u.rol,
                         a.nombre_estudio, a.direccion_estudio, a.rating_promedio, " . $selectExtras . "
            ";
            $stmt = $conexion->prepare($stmtSql);
            if (!$stmt) {
                responderJSON(['error' => 'Error en query'], 500);
            }
            $stmt->bind_param("i", $id_solicitado);
            if (!$stmt->execute()) {
                responderJSON(['error' => 'Error ejecutando query'], 500);
            }
            $result = $stmt->get_result();
            $perfil = $result->fetch_assoc();
            $stmt->close();
            
            if (!$perfil) {
                responderJSON(['error' => 'Artista no encontrado'], 404);
            }
            responderJSON($perfil);
        } catch (Exception $e) {
            responderJSON(['error' => 'Error: ' . $e->getMessage()], 500);
        }
    } else {
        // Perfil propio (requiere sesión)
        if (!isset($_SESSION['usuario_id'])) {
            responderJSON(['error' => 'No autenticado'], 401);
        }
        $id_usuario = $_SESSION['usuario_id'];
        try {
            // Traer campos adicionales (telefono + instagram cuando exista)
            $hasInstagramCol = false;
            $col = $conexion->query("SHOW COLUMNS FROM usuarios LIKE 'instagram'");
            if ($col && $col->num_rows > 0) $hasInstagramCol = true;

            $userSelect = 'u.id_usuario, u.nombre, u.foto_perfil, u.rol, u.telefono, u.ubicacion';
            if ($hasInstagramCol) $userSelect .= ', u.instagram';

            $stmt = $conexion->prepare("SELECT " . $userSelect . " FROM usuarios u WHERE u.id_usuario = ?");
            $stmt->bind_param("i", $id_usuario);
            $stmt->execute();
            $perfil = $stmt->get_result()->fetch_assoc();
            $stmt->close();
            
            // Si es artista, agregar datos adicionales
            if ($perfil && $perfil['rol'] === 'artista') {
                $stmt = $conexion->prepare("
                    SELECT a.nombre_estudio, a.direccion_estudio, a.rating_promedio, a.biografia AS descripcion,
                           GROUP_CONCAT(e.nombre ORDER BY e.id_estilo) AS estilos,
                           GROUP_CONCAT(e.id_estilo ORDER BY e.id_estilo) AS estilos_ids
                    FROM artistas a
                    LEFT JOIN artista_estilos ae ON a.id_artista = ae.id_artista
                    LEFT JOIN estilos e ON ae.id_estilo = e.id_estilo
                    WHERE a.id_usuario = ?
                    GROUP BY a.id_artista
                ");
                $stmt->bind_param("i", $id_usuario);
                $stmt->execute();
                $artista_data = $stmt->get_result()->fetch_assoc();
                $stmt->close();
                if ($artista_data) {
                    $perfil = array_merge($perfil, $artista_data);
                }
            }
            responderJSON($perfil);
        } catch (Exception $e) {
            responderJSON(['error' => 'Error: ' . $e->getMessage()], 500);
        }
    }
}

// === POST: Actualizar perfil ===
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!isset($_SESSION['usuario_id'])) {
        responderJSON(['error' => 'No autenticado'], 401);
    }
    $id_usuario = $_SESSION['usuario_id'];
    $rol = $_SESSION['rol'] ?? 'cliente';

    $data = json_decode(file_get_contents('php://input'), true);

    // Actualizar nombre y foto
    if (isset($data['nombre']) || isset($data['foto']) || isset($data['portada'])) {
        $updates = [];
        $params = [];
        $tipos = '';

        if (isset($data['nombre'])) {
            $nombre = sanitizar($data['nombre']);
            $updates[] = "nombre = ?";
            $params[] = $nombre;
            $tipos .= 's';
        }

        if (isset($data['foto']) && preg_match('/^data:image\/(\w+);base64,/', $data['foto'], $matches)) {
            $extension = $matches[1];
            if (in_array($extension, ['jpeg', 'jpg', 'png', 'webp'])) {
                $nombreFoto = uniqid() . '.' . $extension;
                // Guardar en carpetas públicas del proyecto para perfiles
                $subdir = ($rol === 'artista') ? 'img/perfiles/artistas' : 'img/perfiles/usuarios';
                if (!is_dir($subdir)) mkdir($subdir, 0755, true);
                $ruta = $subdir . '/' . $nombreFoto;
                $binario = base64_decode(preg_replace('/^data:image\/\w+;base64,/', '', $data['foto']));
                // Antes de sobrescribir, eliminar la foto previa si existe
                try {
                    $stmtOld = $conexion->prepare('SELECT foto_perfil FROM usuarios WHERE id_usuario = ? LIMIT 1');
                    $stmtOld->bind_param('i', $id_usuario);
                    $stmtOld->execute();
                    $old = $stmtOld->get_result()->fetch_assoc();
                    $stmtOld->close();
                    if ($old && !empty($old['foto_perfil']) && file_exists($old['foto_perfil'])) {
                        @unlink($old['foto_perfil']);
                    }
                } catch (Exception $ex) {
                    // no bloquear por fallo en unlink
                }

                if (file_put_contents($ruta, $binario)) {
                    // Guardar la ruta relativa para que el frontend la pueda usar directamente
                    $updates[] = "foto_perfil = ?";
                    $params[] = $ruta;
                    $tipos .= 's';
                }
            }
        }

        if (!empty($updates)) {
            $sql = "UPDATE usuarios SET " . implode(', ', $updates) . " WHERE id_usuario = ?";
            $params[] = $id_usuario;
            $tipos .= 'i';
            $stmt = $conexion->prepare($sql);
            $stmt->bind_param($tipos, ...$params);
            $stmt->execute();
            $stmt->close();
        }
    }

    // Nota: La portada del estudio ya no se almacena en la tabla artistas
    // Si se necesita en futuro, considerar crear una tabla separada para portadas

    // Si es artista, actualizar datos adicionales
    if ($rol === 'artista' && (isset($data['estudio']) || isset($data['estilos']) || isset($data['telefono']) || isset($data['instagram']) || isset($data['direccion']))) {
        // Separar actualizaciones en dos tablas: usuarios (telefono, instagram) y artistas (nombre_estudio, direccion_estudio, biografia)
        // Si se envían estado/ciudad, actualizar ubicacion en usuarios
        if (isset($data['estado']) || isset($data['ciudad'])) {
            $estado_n = sanitizar($data['estado'] ?? '');
            $ciudad_n = sanitizar($data['ciudad'] ?? '');
            $ubicacion_n = $ciudad_n && $estado_n ? "$ciudad_n, $estado_n" : ($estado_n ?: null);
            if ($ubicacion_n) {
                $stmtU2 = $conexion->prepare("UPDATE usuarios SET ubicacion = ? WHERE id_usuario = ?");
                $stmtU2->bind_param("si", $ubicacion_n, $id_usuario);
                $stmtU2->execute();
                $stmtU2->close();
            }
        }

        $campos_artista = [
            'estudio' => 'nombre_estudio',
            'calle'   => 'direccion_estudio',
            'biografia' => 'biografia'
        ];
        $updatesA = [];
        $paramsA = [];
        $tiposA = '';

        foreach ($campos_artista as $key => $col) {
            if (isset($data[$key]) && $data[$key] !== '') {
                $updatesA[] = "$col = ?";
                $paramsA[] = sanitizar($data[$key]);
                $tiposA .= 's';
            }
        }

        if (!empty($updatesA)) {
            $sqlA = "UPDATE artistas SET " . implode(', ', $updatesA) . " WHERE id_usuario = ?";
            $paramsA[] = $id_usuario;
            $tiposA .= 'i';
            $stmtA = $conexion->prepare($sqlA);
            $stmtA->bind_param($tiposA, ...$paramsA);
            $stmtA->execute();
            $stmtA->close();
        }

        // Actualizar campos que pertenecen a la tabla usuarios (telefono, instagram)
        $campos_usuario = [];
        $updatesU = [];
        $paramsU = [];
        $tiposU = '';
        if (isset($data['telefono']) && $data['telefono'] !== '') {
            $updatesU[] = "telefono = ?";
            $paramsU[] = sanitizar($data['telefono']);
            $tiposU .= 's';
        }
        if (isset($data['instagram']) && $data['instagram'] !== '') {
            // Solo actualizar instagram si existe la columna en la BD
            $colCheck = $conexion->query("SHOW COLUMNS FROM usuarios LIKE 'instagram'");
            if ($colCheck && $colCheck->num_rows > 0) {
                $updatesU[] = "instagram = ?";
                $paramsU[] = sanitizar($data['instagram']);
                $tiposU .= 's';
            }
        }

        if (!empty($updatesU)) {
            $sqlU = "UPDATE usuarios SET " . implode(', ', $updatesU) . " WHERE id_usuario = ?";
            $paramsU[] = $id_usuario;
            $tiposU .= 'i';
            $stmtU = $conexion->prepare($sqlU);
            $stmtU->bind_param($tiposU, ...$paramsU);
            $stmtU->execute();
            $stmtU->close();
        }

        // Actualizar estilos
        if (isset($data['estilos'])) {
            // Asegurar que estilos sea un array
            $estilos_array = is_array($data['estilos']) ? $data['estilos'] : [];
            
            // Obtener id_artista del usuario
            $stmtA = $conexion->prepare("SELECT id_artista FROM artistas WHERE id_usuario = ? LIMIT 1");
            $stmtA->bind_param('i', $id_usuario);
            $stmtA->execute();
            $resA = $stmtA->get_result();
            $rowA = $resA->fetch_assoc();
            $stmtA->close();
            if ($rowA && isset($rowA['id_artista'])) {
                $id_artista = (int)$rowA['id_artista'];

                // Eliminar estilos previos para este artista
                $stmtDel = $conexion->prepare("DELETE FROM artista_estilos WHERE id_artista = ?");
                $stmtDel->bind_param('i', $id_artista);
                $stmtDel->execute();
                $stmtDel->close();

                // Insertar cada estilo de forma segura
                if (!empty($estilos_array)) {
                    $stmtIns = $conexion->prepare("INSERT INTO artista_estilos (id_artista, id_estilo) VALUES (?, ?)");
                    foreach ($estilos_array as $estilo) {
                        // Limpiar espacios
                        $estilo = trim($estilo);
                        if (empty($estilo)) continue;
                        
                        // Si es string (nombre), buscar ID. Si es número, usarlo directo
                        if (is_numeric($estilo)) {
                            $id_estilo = (int)$estilo;
                        } else {
                            // Buscar ID por nombre de estilo
                            $stmtFind = $conexion->prepare("SELECT id_estilo FROM estilos WHERE LOWER(nombre) = LOWER(?) LIMIT 1");
                            $stmtFind->bind_param('s', $estilo);
                            $stmtFind->execute();
                            $res = $stmtFind->get_result();
                            $row = $res->fetch_assoc();
                            $stmtFind->close();
                            if (!$row) continue; // Saltar si no existe el estilo
                            $id_estilo = (int)$row['id_estilo'];
                        }
                        $stmtIns->bind_param('ii', $id_artista, $id_estilo);
                        $stmtIns->execute();
                    }
                    $stmtIns->close();
                }
            }
        }
    }

    // Si se actualizó la foto, devolver la ruta para que el frontend actualice la vista
    $respuesta = ['exito' => true, 'mensaje' => 'Perfil actualizado'];
    if (!empty($ruta)) {
        $respuesta['foto_perfil'] = $ruta;
    }
    responderJSON($respuesta);
}
?>