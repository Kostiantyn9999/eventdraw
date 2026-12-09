<?php
// Keep shared-plan responses parseable even when storage is unavailable.
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function scene_response($status, $data)
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_SLASHES);
    exit;
}

function scene_error($status, $code, $message)
{
    scene_response($status, [
        'success' => false,
        'error' => $message,
        'code' => $code,
    ]);
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    scene_error(405, 'METHOD_NOT_ALLOWED', 'Use POST to share a plan.');
}

$scene_data = @file_get_contents('php://input');
if ($scene_data === false || trim($scene_data) === '') {
    scene_error(400, 'INVALID_SCENE', 'No plan data was received. Please reload the plan and try again.');
}

$scene = json_decode($scene_data);
if (json_last_error() !== JSON_ERROR_NONE || !is_object($scene)
    || !isset($scene->groups, $scene->shapes)
    || !is_array($scene->groups) || !is_array($scene->shapes)) {
    scene_error(400, 'INVALID_SCENE', 'The plan data is invalid. Please reload the plan and try again.');
}

// This fixed directory is also used by the existing shared-plan readers.
// Do not accept a path from the request or change permissions on existing files.
$target_dir = __DIR__ . DIRECTORY_SEPARATOR . 'uploads_scenes';
if (!@is_dir($target_dir) && !@mkdir($target_dir, 0755) && !@is_dir($target_dir)) {
    scene_error(500, 'STORAGE_UNAVAILABLE', 'Shared plan storage is unavailable. Please ask your administrator to check the server upload folder.');
}
if (!@is_writable($target_dir)) {
    scene_error(500, 'STORAGE_UNAVAILABLE', 'Shared plan storage is not writable. Please ask your administrator to check the server upload folder.');
}

$handle = false;
if (!function_exists('random_bytes')) {
    scene_error(500, 'SAVE_FAILED', 'The server could not create a secure share link. Please ask your administrator to check PHP support.');
}
for ($attempt = 0; $attempt < 3; $attempt++) {
    try {
        // 200 bits of randomness; lowercase hexadecimal works with existing URLs.
        $share_id = bin2hex(random_bytes(25));
    } catch (Throwable $error) {
        scene_error(500, 'SAVE_FAILED', 'The server could not create a share link. Please try again.');
    }
    $target_file = $target_dir . DIRECTORY_SEPARATOR . $share_id . '.eventdraw';
    // Exclusive creation guarantees an existing shared plan is never overwritten.
    $handle = @fopen($target_file, 'xb');
    if ($handle !== false) {
        break;
    }
    if (!@file_exists($target_file)) {
        scene_error(500, 'SAVE_FAILED', 'The server could not save the shared plan. Please check available storage and try again.');
    }
}
if ($handle === false) {
    scene_error(500, 'SAVE_FAILED', 'The server could not create a share link. Please try again.');
}

// Retain the original JSON bytes so optional fields and number formats survive.
$length = strlen($scene_data);
$written = 0;
while ($written < $length) {
    $count = @fwrite($handle, substr($scene_data, $written));
    if ($count === false || $count === 0) {
        break;
    }
    $written += $count;
}
$flushed = @fflush($handle);
$closed = @fclose($handle);
if ($written !== $length || !$flushed || !$closed) {
    @unlink($target_file);
    scene_error(500, 'SAVE_FAILED', 'The server could not save the complete plan. Please check available storage and try again.');
}

scene_response(200, [
    'success' => true,
    'error' => '',
    'link' => $share_id,
]);
