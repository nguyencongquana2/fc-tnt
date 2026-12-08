"""
Fine-tune mô hình "hiểu câu hỏi" của Trợ lý FC TNT bằng QLoRA (vừa GPU 6GB).

Đầu vào: train.jsonl / valid.jsonl do finetune/dataset.ts tạo (mỗi dòng có "messages": system, user, assistant).
Đầu ra:  <out>/lora    lớp LoRA đã học
         <out>/merged  mô hình đầy đủ (gốc + LoRA) để chuyển sang GGUF chạy bằng llama.cpp

Chạy: python finetune/train.py --data D:/TNT-AI/data --out D:/TNT-AI/out
"""

import argparse
import json
import os
from pathlib import Path

import torch
from datasets import load_dataset
from peft import LoraConfig, PeftModel, prepare_model_for_kbit_training
from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig
from trl import SFTConfig, SFTTrainer

parser = argparse.ArgumentParser()
parser.add_argument("--base", default="Qwen/Qwen2.5-1.5B-Instruct")
parser.add_argument("--data", required=True)
parser.add_argument("--out", required=True)
parser.add_argument("--epochs", type=float, default=2)
parser.add_argument("--lr", type=float, default=2e-4)
parser.add_argument("--rank", type=int, default=16)
parser.add_argument("--max-length", type=int, default=1024)
parser.add_argument("--batch", type=int, default=2)
parser.add_argument("--accum", type=int, default=8)
parser.add_argument("--merge-only", action="store_true", help="Bỏ qua huấn luyện, chỉ gộp <out>/lora có sẵn")
args = parser.parse_args()

out = Path(args.out)
bf16 = torch.cuda.is_available() and torch.cuda.is_bf16_supported()
dtype = torch.bfloat16 if bf16 else torch.float16


def merge():
    """Gộp LoRA vào mô hình gốc (độ chính xác đầy đủ, trên CPU) để chuyển sang GGUF."""
    tokenizer = AutoTokenizer.from_pretrained(str(out / "lora"))
    # Không dùng device_map: nạp kiểu "meta" sẽ bỏ trống lớp embedding dùng chung (tied) khiến lúc lưu bị lỗi
    base = AutoModelForCausalLM.from_pretrained(args.base, torch_dtype=torch.float16, low_cpu_mem_usage=False)
    merged = PeftModel.from_pretrained(base, str(out / "lora")).merge_and_unload()
    merged.save_pretrained(str(out / "merged"), safe_serialization=True)
    tokenizer.save_pretrained(str(out / "merged"))
    print(f"Xong. LoRA: {out / 'lora'}  |  Mô hình đã gộp: {out / 'merged'}")


def train():
    def to_prompt_completion(row):
        # Chỉ tính loss trên câu trả lời JSON, không bắt mô hình học thuộc prompt hệ thống.
        return {"prompt": row["messages"][:2], "completion": row["messages"][2:]}


    data = load_dataset("json", data_files={"train": f"{args.data}/train.jsonl", "valid": f"{args.data}/valid.jsonl"})
    data = data.map(to_prompt_completion, remove_columns=data["train"].column_names)

    tokenizer = AutoTokenizer.from_pretrained(args.base)
    model = AutoModelForCausalLM.from_pretrained(
        args.base,
        quantization_config=BitsAndBytesConfig(
            load_in_4bit=True, bnb_4bit_quant_type="nf4", bnb_4bit_use_double_quant=True, bnb_4bit_compute_dtype=dtype
        ),
        torch_dtype=dtype,
        device_map={"": 0},
    )
    model = prepare_model_for_kbit_training(model, use_gradient_checkpointing=True)

    trainer = SFTTrainer(
        model=model,
        processing_class=tokenizer,
        train_dataset=data["train"],
        eval_dataset=data["valid"],
        peft_config=LoraConfig(
            r=args.rank, lora_alpha=args.rank * 2, lora_dropout=0.05, task_type="CAUSAL_LM",
            target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"],
        ),
        args=SFTConfig(
            output_dir=str(out / "checkpoints"),
            num_train_epochs=args.epochs,
            learning_rate=args.lr,
            lr_scheduler_type="cosine",
            warmup_ratio=0.05,
            per_device_train_batch_size=args.batch,
            per_device_eval_batch_size=args.batch,
            gradient_accumulation_steps=args.accum,
            gradient_checkpointing=True,
            max_length=args.max_length,
            bf16=bf16,
            fp16=not bf16,
            logging_steps=10,
            eval_strategy="steps",
            eval_steps=100,
            save_strategy="steps",
            save_steps=100,
            save_total_limit=2,
            load_best_model_at_end=True,
            report_to="none",
            optim="paged_adamw_8bit",
            dataloader_num_workers=0,
        ),
    )
    trainer.train()
    trainer.save_model(str(out / "lora"))
    tokenizer.save_pretrained(str(out / "lora"))
    (out / "lora" / "train-args.json").write_text(json.dumps(vars(args), ensure_ascii=False, indent=2), encoding="utf-8")
    del model, trainer
    torch.cuda.empty_cache()


if not args.merge_only:
    train()
merge()
os._exit(0)
