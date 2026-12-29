-- الجهاز يعرض صورة الهدف عند الضغط المطول (من نسخة 1.0.3 بناء 17)
alter table goals.devices add column if not exists pic boolean not null default false;
