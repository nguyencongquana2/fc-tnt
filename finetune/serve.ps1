# Chạy mô hình Trợ lý FC TNT trên laptop bằng llama.cpp (Vulkan, dùng GPU RTX).
# Máy chủ web gọi vào đây qua LLM_BASE_URL=http://127.0.0.1:8080/v1 (hoặc địa chỉ Cloudflare Tunnel).
#
# Dùng: powershell -ExecutionPolicy Bypass -File finetune\serve.ps1 [-Model đường_dẫn.gguf] [-Port 8080]
# Đặt biến môi trường LLM_API_KEY trước khi chạy để chỉ ai có khóa mới gọi được (bắt buộc khi mở ra Internet).

param(
  [string]$Model = "D:\TNT-AI\models\tnt-assistant-v1-q4_k_m.gguf",
  [int]$Port = 8080,
  [string]$Root = "D:\TNT-AI"
)

$server = Join-Path $Root "llama-bin\llama-server.exe"
if (-not (Test-Path $server)) { throw "Không thấy $server. Xem finetune\README.md, bước cài llama.cpp." }
if (-not (Test-Path $Model)) { throw "Không thấy mô hình $Model" }

# Thứ tự card đồ họa có thể đổi sau khi khởi động lại máy (card Intel tích hợp có lúc là Vulkan0),
# nên tìm card NVIDIA theo tên thay vì ghi cứng số thứ tự.
$device = (& $server --list-devices 2>&1 | Select-String -Pattern '^\s*(Vulkan\d+):.*NVIDIA' | Select-Object -First 1).Matches.Groups[1].Value
if (-not $device) { Write-Warning "Không thấy card NVIDIA, mô hình sẽ chạy chậm hơn trên card mặc định."; $device = "Vulkan0" }
Write-Host "Chạy trên $device"

$arguments = @(
  "-m", $Model,
  "--alias", "tnt-assistant",
  "--host", "127.0.0.1",
  "--port", $Port,
  "--device", $device,
  "-ngl", "99",
  "-c", "4096",
  "--parallel", "2"
)
if ($env:LLM_API_KEY) { $arguments += @("--api-key", $env:LLM_API_KEY) }
else { Write-Warning "Chưa đặt LLM_API_KEY: ai vào được cổng $Port cũng gọi được mô hình. Chỉ nên dùng khi thử trên máy." }

& $server @arguments
