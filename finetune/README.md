# Fine-tune mô hình "hiểu câu hỏi" cho Trợ lý FC TNT

Mô hình chỉ làm một việc: đọc câu hỏi tiếng Việt mà bộ luật (`src/modules/assistant/understand.ts`) không hiểu, rồi trả về
một JSON cho biết cần tra cứu gì, ví dụ `{"tool":"leaderboard","metric":"goals"}`. Số liệu vẫn do code đọc từ database,
mô hình không thấy số dư hay thông tin cá nhân. Xem `src/modules/assistant/llm-planner.ts`.

- Mô hình gốc: `Qwen/Qwen2.5-1.5B-Instruct` (Apache 2.0)
- Cách học: QLoRA (mô hình gốc nén 4-bit, chỉ học lớp LoRA nhỏ), vừa GPU 6GB
- Chạy mô hình: llama.cpp bản Vulkan (không cần driver NVIDIA mới)

Mã nguồn nằm ở đây; dữ liệu, môi trường Python và mô hình nằm ngoài repo, mặc định ở `D:\TNT-AI`.

| File | Việc |
|---|---|
| `dataset.ts` | Sinh dữ liệu huấn luyện: mẫu câu + biến tấu (bỏ dấu, viết tắt, gõ sai), dùng đúng prompt của `llm-planner.ts` |
| `train.py` | Huấn luyện QLoRA, gộp LoRA vào mô hình gốc |
| `eval.ts` | Chấm điểm mô hình và bộ luật trên một tập câu có đáp án |
| `serve.ps1` | Chạy mô hình bằng `llama-server` (API chuẩn OpenAI) |

## Cài đặt (một lần)

```powershell
# Python 3.12, PyTorch bản CUDA 11.8 (chạy được với driver NVIDIA cũ)
py -3.12 -m venv D:\TNT-AI\venv
D:\TNT-AI\venv\Scripts\pip install torch==2.7.1 --index-url https://download.pytorch.org/whl/cu118
D:\TNT-AI\venv\Scripts\pip install "transformers>=4.51,<5" peft trl datasets accelerate bitsandbytes sentencepiece protobuf "huggingface_hub[cli]"

# llama.cpp: bản Windows Vulkan (llama-server, llama-quantize) + mã nguồn (script chuyển GGUF)
# https://github.com/ggml-org/llama.cpp/releases  → llama-bXXXX-bin-win-vulkan-x64.zip giải nén vào D:\TNT-AI\llama-bin
git clone --depth 1 https://github.com/ggml-org/llama.cpp D:\TNT-AI\llama.cpp
D:\TNT-AI\venv\Scripts\pip install -e D:\TNT-AI\llama.cpp\gguf-py
```

## Các bước

```powershell
# 1. Sinh dữ liệu: train.jsonl (học), valid.jsonl (kiểm tra), heldout.jsonl (kiểu hỏi mô hình chưa từng thấy)
node finetune/dataset.ts D:/TNT-AI/data 4000

# 2. Huấn luyện (~30–60 phút trên RTX 3060 6GB). Mô hình trọng số tải về D:\TNT-AI\hf
$env:HF_HOME = "D:\TNT-AI\hf"
D:\TNT-AI\venv\Scripts\python finetune/train.py --data D:/TNT-AI/data --out D:/TNT-AI/out

# 3. Chuyển sang GGUF rồi nén 4-bit (~1GB)
D:\TNT-AI\venv\Scripts\python D:\TNT-AI\llama.cpp\convert_hf_to_gguf.py D:\TNT-AI\out\merged --outtype f16 --outfile D:\TNT-AI\models\tnt-assistant-f16.gguf
D:\TNT-AI\llama-bin\llama-quantize.exe D:\TNT-AI\models\tnt-assistant-f16.gguf D:\TNT-AI\models\tnt-assistant-v1-q4_k_m.gguf Q4_K_M

# 4. Chạy mô hình và chấm điểm
powershell -ExecutionPolicy Bypass -File finetune\serve.ps1
node finetune/eval.ts D:/TNT-AI/data/valid.jsonl   --url http://127.0.0.1:8080/v1
node finetune/eval.ts D:/TNT-AI/data/heldout.jsonl --url http://127.0.0.1:8080/v1

# 5. Dùng trong web: thêm vào .env (không commit) rồi khởi động lại máy chủ
#    LLM_BASE_URL=http://127.0.0.1:8080/v1
#    LLM_MODEL=tnt-assistant
```

## Đọc kết quả chấm

- **Bộ luật**: chỉ dùng code, như khi không có mô hình. Đây là mốc để so.
- **Mô hình**: JSON mô hình trả về, chưa qua kiểm tra của máy chủ.
- **Câu luật bó tay**: chỉ tính những câu bộ luật không hiểu. Đây là phần việc thật của mô hình.
- **Cả hệ thống**: bộ luật trước, không hiểu mới hỏi mô hình, rồi máy chủ kiểm tra lại. Đây là thứ người dùng thấy.
- **An toàn**: câu trò chuyện mô hình tự viết không được chứa con số.

Chỉ thay mô hình đang dùng khi bản mới không kém hơn ở bất kỳ tập nào.

## Cải thiện lần sau

1. Gom các câu bị hiểu sai (từ `eval.ts` hoặc người dùng thật).
2. Thêm mẫu câu vào `dataset.ts` (thêm cả vào nhóm `...Heldout` để đo trung thực).
3. Chạy lại từ bước 1, **luôn huấn luyện từ mô hình gốc** với toàn bộ dữ liệu, để mô hình không quên cái cũ.
4. Đặt tên file theo phiên bản (`tnt-assistant-v2-q4_k_m.gguf`) để quay lại bản cũ khi cần.

Thêm cầu thủ, đối thủ mới hay sang tháng mới **không** cần huấn luyện lại: danh sách tên và ngày hôm nay nằm trong prompt.
