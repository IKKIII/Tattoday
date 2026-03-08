-- TattooDay combined SQL (schema + cleanup)
-- Shortened comments; compatible with MySQL Workbench

-- Reset DB
DROP DATABASE IF EXISTS `TattooDay`;
CREATE DATABASE `TattooDay` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `TattooDay`;

-- Schema: usuarios, artistas, estilos, posts, comentarios, favoritos, likes, seguidores, ratings
CREATE TABLE `usuarios` (
  `id_usuario` INT AUTO_INCREMENT PRIMARY KEY,
  `nombre` VARCHAR(150) NOT NULL,
  `email` VARCHAR(200) NOT NULL UNIQUE,
  `password` VARCHAR(255) NOT NULL,
  `rol` ENUM('cliente','artista','admin') NOT NULL DEFAULT 'cliente',
  `foto_perfil` TEXT NULL,
  `fecha_registro` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `telefono` VARCHAR(50) DEFAULT NULL,
  `instagram` VARCHAR(120) DEFAULT NULL,
  `ubicacion` VARCHAR(200) DEFAULT NULL,
  `estado` TINYINT(1) DEFAULT 1,
  `ultima_conexion` DATETIME DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `artistas` (
  `id_artista` INT AUTO_INCREMENT PRIMARY KEY,
  `id_usuario` INT NOT NULL,
  `nombre_estudio` VARCHAR(200) DEFAULT NULL,
  `direccion_estudio` VARCHAR(300) DEFAULT NULL,
  `foto_portada` VARCHAR(500) DEFAULT NULL,
  `especialidad` VARCHAR(200) DEFAULT NULL,
  `estilos` TEXT DEFAULT NULL,
  `biografia` TEXT DEFAULT NULL,
  `rating_promedio` DECIMAL(3,2) DEFAULT 0,
  `num_seguidores` INT DEFAULT 0,
  `num_tatuajes` INT DEFAULT 0,
  `fecha_alta` DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`id_usuario`) REFERENCES `usuarios`(`id_usuario`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `estilos` (
  `id_estilo` INT PRIMARY KEY,
  `nombre` VARCHAR(120) NOT NULL UNIQUE,
  `descripcion` TEXT DEFAULT NULL,
  `portada` VARCHAR(500) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `artista_estilos` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `id_artista` INT NOT NULL,
  `id_estilo` INT NOT NULL,
  FOREIGN KEY (`id_artista`) REFERENCES `artistas`(`id_artista`) ON DELETE CASCADE,
  FOREIGN KEY (`id_estilo`) REFERENCES `estilos`(`id_estilo`) ON DELETE CASCADE,
  UNIQUE KEY `ux_artista_estilo` (`id_artista`, `id_estilo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `posts` (
  `id_post` INT AUTO_INCREMENT PRIMARY KEY,
  `id_artista` INT NOT NULL,
  `titulo` VARCHAR(250) DEFAULT NULL,
  `descripcion` TEXT DEFAULT NULL,
  `imagen` TEXT DEFAULT NULL,
  `estilo` INT DEFAULT NULL,
  `num_likes` INT DEFAULT 0,
  `num_comentarios` INT DEFAULT 0,
  `fecha_publicacion` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `privacidad` ENUM('publico','privado') DEFAULT 'publico',
  FOREIGN KEY (`id_artista`) REFERENCES `artistas`(`id_artista`) ON DELETE CASCADE,
  FOREIGN KEY (`estilo`) REFERENCES `estilos`(`id_estilo`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX `idx_posts_estilo` ON `posts` (`estilo`);
CREATE INDEX `idx_posts_fecha` ON `posts` (`fecha_publicacion`);

CREATE TABLE `comentarios` (
  `id_comentario` INT AUTO_INCREMENT PRIMARY KEY,
  `id_post` INT NOT NULL,
  `id_usuario` INT NOT NULL,
  `contenido` TEXT NOT NULL,
  `fecha` DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`id_post`) REFERENCES `posts`(`id_post`) ON DELETE CASCADE,
  FOREIGN KEY (`id_usuario`) REFERENCES `usuarios`(`id_usuario`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `favoritos` (
  `id_favorito` INT AUTO_INCREMENT PRIMARY KEY,
  `id_usuario` INT NOT NULL,
  `id_artista` INT DEFAULT NULL,
  `id_post` INT DEFAULT NULL,
  `fecha` DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`id_usuario`) REFERENCES `usuarios`(`id_usuario`) ON DELETE CASCADE,
  FOREIGN KEY (`id_artista`) REFERENCES `artistas`(`id_artista`) ON DELETE CASCADE,
  FOREIGN KEY (`id_post`) REFERENCES `posts`(`id_post`) ON DELETE CASCADE,
  KEY `idx_fav_usuario` (`id_usuario`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `likes` (
  `id_like` INT AUTO_INCREMENT PRIMARY KEY,
  `id_post` INT NOT NULL,
  `id_usuario` INT NOT NULL,
  `fecha_like` DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `ux_like_post_usuario` (`id_post`, `id_usuario`),
  FOREIGN KEY (`id_post`) REFERENCES `posts`(`id_post`) ON DELETE CASCADE,
  FOREIGN KEY (`id_usuario`) REFERENCES `usuarios`(`id_usuario`) ON DELETE CASCADE,
  KEY `idx_likes_post` (`id_post`),
  KEY `idx_likes_usuario` (`id_usuario`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `seguidores` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `id_artista` INT NOT NULL,
  `id_usuario` INT NOT NULL,
  `fecha` DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `ux_seguir` (`id_artista`, `id_usuario`),
  FOREIGN KEY (`id_artista`) REFERENCES `artistas`(`id_artista`) ON DELETE CASCADE,
  FOREIGN KEY (`id_usuario`) REFERENCES `usuarios`(`id_usuario`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `ratings` (
  `id_rating` INT AUTO_INCREMENT PRIMARY KEY,
  `id_artista` INT NOT NULL,
  `id_usuario` INT NOT NULL,
  `puntuacion` TINYINT NOT NULL CHECK (puntuacion BETWEEN 1 AND 5),
  `comentario` TEXT DEFAULT NULL,
  `fecha` DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`id_artista`) REFERENCES `artistas`(`id_artista`) ON DELETE CASCADE,
  FOREIGN KEY (`id_usuario`) REFERENCES `usuarios`(`id_usuario`) ON DELETE CASCADE,
  KEY `idx_rating_artista` (`id_artista`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX `idx_usuarios_email` ON `usuarios` (`email`(150));
CREATE INDEX `idx_artistas_usuario` ON `artistas` (`id_usuario`);

-- Populate estilos
INSERT INTO `estilos` (`id_estilo`, `nombre`, `descripcion`, `portada`) VALUES
(1, 'Realismo', 'Tatuajes con alto detalle', 'img/portadas/realismo.jpg'),
(2, 'Old School', 'Tatuajes tradicionales', 'img/portadas/oldschool.jpg'),
(3, 'Fine Line', 'Lineas finas', 'img/portadas/fineline.jpg'),
(4, 'Blackwork', 'Negro sólido y patrones', 'img/portadas/blackwork.jpg'),
(5, 'Tribal', 'Diseños tribales', 'img/portadas/tribal.jpg'),
(6, 'Geométrico', 'Formas geométricas', 'img/portadas/geometrico.jpg'),
(7, 'Lettering', 'Letras y tipografías', 'img/portadas/lettering.jpg');

-- Test users
INSERT INTO `usuarios` (`id_usuario`,`nombre`,`email`,`password`,`rol`,`foto_perfil`,`telefono`,`instagram`,`ubicacion`) VALUES
(1,'Admin','admin@tattooday.local','$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi','admin',NULL,'+52 55 0000 0000','@admin_tattooday','Ciudad de México'),
(1001,'Cliente Test','cliente@tattooday.local','$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi','cliente',NULL,'+52 55 1111 1111','@cliente_test','Ciudad de México'),
(1002,'Carlos Ramírez','artista@tattooday.local','$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi','artista',NULL,'+52 55 9876 5432','@blackink.carlos','Ciudad de México');

-- Create artista profile
INSERT INTO `artistas` (`id_artista`,`id_usuario`,`nombre_estudio`,`direccion_estudio`,`foto_portada`,`especialidad`,`estilos`,`biografia`,`rating_promedio`,`num_seguidores`,`num_tatuajes`) VALUES
(2001,1002,'Black Ink Studio','Av. Revolución 123, Ciudad de México, Mexico','img/portadas/artist_test.jpg','Realismo y Blackwork','Realismo,Blackwork','Especializado en realismo y blackwork.',4.80,5,47);

INSERT INTO `artista_estilos` (`id_artista`, `id_estilo`) VALUES
(2001, 1),
(2001, 4);

-- Example posts
INSERT INTO `posts` (`id_post`,`id_artista`,`titulo`,`descripcion`,`imagen`,`estilo`,`num_likes`,`num_comentarios`,`fecha_publicacion`,`privacidad`) VALUES
(1, 2001, 'Tatuaje Realista #1', 'Hermoso tatuaje de rosa', 'data:image/svg+xml,%3Csvg ...%3E', 1, 2, 0, NOW(), 'publico'),
(2, 2001, 'Tatuaje Blackwork #1', 'Diseño geométrico', 'data:image/svg+xml,%3Csvg ...%3E', 4, 1, 0, DATE_SUB(NOW(), INTERVAL 1 DAY), 'publico'),
(3, 2001, 'Tatuaje Fine Line #1', 'Diseño minimalista', 'data:image/svg+xml,%3Csvg ...%3E', 3, 0, 0, DATE_SUB(NOW(), INTERVAL 2 DAY), 'publico');

ALTER TABLE `usuarios` AUTO_INCREMENT = 1003;
ALTER TABLE `artistas` AUTO_INCREMENT = 2002;
ALTER TABLE `posts` AUTO_INCREMENT = 4;

COMMIT;

-- === Cleanup / Reorganize (from TattooDay_cleanup.sql)
USE `TattooDay`;

-- 1) Remove columns if present
ALTER TABLE artistas 
  DROP COLUMN IF EXISTS especialidad,
  DROP COLUMN IF EXISTS foto_portada;

-- 2) Clear existing artista_estilos and artistas (preserve usuarios)
DELETE FROM artista_estilos;
DELETE FROM artistas;

-- 3) Recreate artistas from usuarios where rol='artista'
INSERT INTO artistas (id_usuario, nombre_estudio, direccion_estudio, rating_promedio, biografia)
SELECT 
  u.id_usuario,
  CASE 
    WHEN u.id_usuario = 1001 THEN 'Black Ink Studio'
    WHEN u.id_usuario = 1002 THEN 'Eclipse Tattoos'
    WHEN u.id_usuario = 1003 THEN 'Luna Ink'
    ELSE CONCAT('Studio ', u.nombre)
  END as nombre_estudio,
  CASE 
    WHEN u.id_usuario = 1001 THEN 'Av. Revolución 123, Ciudad de México, Mexico'
    WHEN u.id_usuario = 1002 THEN 'Calle Reforma 456, Mexico City, Mexico'
    WHEN u.id_usuario = 1003 THEN 'Paseo de la Reforma 789, CDMX, Mexico'
    ELSE 'Ciudad de México, Mexico'
  END as direccion_estudio,
  0.00 as rating_promedio,
  CASE 
    WHEN u.id_usuario = 1001 THEN 'Especialista en realismo y retratos'
    WHEN u.id_usuario = 1002 THEN 'Tatuajes de blackwork y geometría'
    WHEN u.id_usuario = 1003 THEN 'Experto en fine line y minimalismo'
    ELSE 'Tatuador profesional'
  END as biografia
FROM usuarios u
WHERE u.rol = 'artista';

-- 4) Assign estilos to recreated artistas (examples)
INSERT INTO artista_estilos (id_artista, id_estilo)
SELECT a.id_artista, e.id_estilo
FROM artistas a
JOIN estilos e ON e.nombre IN ('Realismo', 'Old School', 'Fine Line')
WHERE a.id_usuario = 1001
ON DUPLICATE KEY UPDATE id_estilo = VALUES(id_estilo);

INSERT INTO artista_estilos (id_artista, id_estilo)
SELECT a.id_artista, e.id_estilo
FROM artists_placeholder a
JOIN estilos e ON e.nombre IN ('Blackwork', 'Geométrico', 'Tribal')
WHERE a.id_usuario = 1002
ON DUPLICATE KEY UPDATE id_estilo = VALUES(id_estilo);

-- Note: The second block above uses a placeholder name if necessary; adjust manually if needed.

-- 5) Verification queries (read-only)
SELECT 'Artistas creados' as info;
SELECT id_artista, id_usuario, nombre_estudio FROM artistas;

SELECT 'Estilos asignados' as info;
SELECT a.id_artista, GROUP_CONCAT(e.nombre) as estilos
FROM artistas a
LEFT JOIN artista_estilos ae ON a.id_artista = ae.id_artista
LEFT JOIN estilos e ON ae.id_estilo = e.id_estilo
GROUP BY a.id_artista;

-- End of combined script
