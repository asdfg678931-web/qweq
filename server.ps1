# PowerShell Lightweight HTTP Server
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://127.0.0.1:8000/")
$listener.Start()
Write-Host "Listening on http://127.0.0.1:8000/ ..."

try {
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $request = $context.Request
        $response = $context.Response
        
        $url = $request.Url.LocalPath
        if ($url -eq "/") { $url = "/index.html" }
        
        # Remove leading slash and combine path
        $relPath = $url.TrimStart('/')
        $filePath = [System.IO.Path]::Combine((Get-Location).Path, $relPath)
        
        if (Test-Path $filePath -PathType Leaf) {
            $bytes = [System.IO.File]::ReadAllBytes($filePath)
            $response.ContentLength64 = $bytes.Length
            
            # Set content type header
            if ($url.EndsWith(".html")) {
                $response.ContentType = "text/html; charset=utf-8"
            } elseif ($url.EndsWith(".css")) {
                $response.ContentType = "text/css; charset=utf-8"
            } elseif ($url.EndsWith(".js")) {
                $response.ContentType = "application/javascript; charset=utf-8"
            }
            
            $response.OutputStream.Write($bytes, 0, $bytes.Length)
        } else {
            $response.StatusCode = 404
            $statusBytes = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
            $response.OutputStream.Write($statusBytes, 0, $statusBytes.Length)
        }
        $response.Close()
    }
} finally {
    $listener.Stop()
}
