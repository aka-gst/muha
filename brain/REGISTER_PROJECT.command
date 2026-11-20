#!/bin/bash
set -e
cd "$(dirname "$0")"
echo "Добавить проект в Project Brain"
read -r -p "ID (например uno-game): " ID
read -r -p "Название: " NAME
read -r -p "Путь к папке проекта (можно перетащить сюда): " PTH
read -r -p "Короткое описание: " DESC
node scripts/register-project.mjs "$ID" "$NAME" "$PTH" "$DESC"
read -r -p "Enter..." _
