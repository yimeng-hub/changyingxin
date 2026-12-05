#!/usr/bin/env bash
# 一键上传 dist/ 到 OSS（增量同步 + 自动清理旧文件 + 上传后校验）
#
# 用法：
#   bash deploy/upload.sh                 # 首次会提示输入 AccessKey
#   BUCKET=其他bucket bash deploy/upload.sh
#
# 说明：
#   - 使用 ossutil sync：只上传有变化的文件，秒级完成；--delete 会删掉线上多余文件
#   - 上传前请先执行 npm run build:static 生成 dist/
set -euo pipefail

BUCKET="${BUCKET:-tecshin-web}"
ENDPOINT="${ENDPOINT:-https://oss-cn-beijing.aliyuncs.com}"
REGION_HOST="${REGION_HOST:-oss-cn-beijing.aliyuncs.com}"
DIST="$(cd "$(dirname "$0")/.." && pwd)/dist"
CONF="${OSSUTIL_CONFIG:-$HOME/.ossutilconfig}"

# 优先用 PATH 里的 ossutil，否则回退到 ~/bin/ossutil
if command -v ossutil >/dev/null 2>&1; then
  OSSUTIL="$(command -v ossutil)"
elif [ -x "$HOME/bin/ossutil" ]; then
  OSSUTIL="$HOME/bin/ossutil"
else
  echo "❌ 未找到 ossutil，请先安装"; exit 1
fi

[ -f "$DIST/index.html" ] || {
  echo "❌ 未找到 dist/index.html，请先执行：npm run build:static"; exit 1;
}

# 重新录入密钥：FORCE_CONFIG=1 bash deploy/upload.sh
[ "${FORCE_CONFIG:-0}" = "1" ] && rm -f "$CONF"

# 首次使用：录入 AccessKey（只保存在本机 ~/.ossutilconfig）
# 优先级：环境变量 > 剪贴板 > 交互输入
#   方式1（推荐，密钥不落盘到仓库）：export OSS_AK_ID=xxx; export OSS_AK_SECRET=xxx; bash deploy/upload.sh
#   方式2：FORCE_CONFIG=1 FROM_CLIP=1 bash deploy/upload.sh（先把 Secret 复制到剪贴板）
if [ ! -f "$CONF" ]; then
  echo "首次使用，需要填写 AccessKey（仅保存在本机，不会上传到别处）"

  if [ -n "${OSS_AK_ID:-}" ] && [ -n "${OSS_AK_SECRET:-}" ]; then
    AKID="$OSS_AK_ID"; AKSEC="$OSS_AK_SECRET"
    echo "  已从环境变量读取 AccessKey"
  elif [ "${FROM_CLIP:-0}" = "1" ]; then
    # 剪贴板里放 Secret（点页面「复制」按钮后直接运行）
    AKSEC=$(pbpaste 2>/dev/null | tr -d '[:space:]' || true)
    echo "  已从剪贴板读取 Secret，长度 ${#AKSEC}"
    read -rp "  AccessKey ID     : " AKID
  else
    read -rp  "  AccessKey ID     : " AKID
    read -rsp "  AccessKey Secret : " AKSEC; echo
  fi

  AKID=$(printf '%s' "$AKID" | tr -d '[:space:]')
  AKSEC=$(printf '%s' "$AKSEC" | tr -d '[:space:]')

  # 格式校验：ID 24 位且以 LTAI 开头；Secret 30 位
  if [ "${#AKID}" -ne 24 ] || [ "${#AKSEC}" -ne 30 ]; then
    echo ""
    echo "  ❌ 格式不对：ID 应为 24 位（当前 ${#AKID}），Secret 应为 30 位（当前 ${#AKSEC}）"
    echo "     说明粘贴的内容多了或少了。请到 RAM 控制台点「复制」按钮，然后运行："
    echo "     FORCE_CONFIG=1 FROM_CLIP=1 bash deploy/upload.sh"
    exit 1
  fi

  "$OSSUTIL" config -e "$ENDPOINT" -i "$AKID" -k "$AKSEC" -L CH -c "$CONF" >/dev/null
  echo "  ✅ 已保存到 $CONF"

  # 立刻验证密钥是否可用
  if ! "$OSSUTIL" ls "oss://$BUCKET/" -c "$CONF" --short >/dev/null 2>&1; then
    echo "  ❌ 密钥校验失败，请确认：① 该 RAM 用户已授权 AliyunOSSFullAccess ② 密钥与用户匹配"
    exit 1
  fi
  echo "  ✅ 密钥校验通过"
fi

TOTAL=$(find "$DIST" -type f | wc -l | tr -d ' ')
echo ""
echo "==> 同步 $TOTAL 个文件 → oss://$BUCKET/（只传变化的部分）"
"$OSSUTIL" sync "$DIST/" "oss://$BUCKET/" --delete -u -f --jobs 10 -e "$ENDPOINT" -c "$CONF"

echo ""
echo "==> 校验关键文件"
FAIL=0
for f in index.html data/products.json en/index.html about.html 404.html sitemap.xml robots.txt; do
  code=$(curl -s -o /dev/null -w '%{http_code}' -m 15 "https://$BUCKET.$REGION_HOST/$f" || echo 000)
  printf "  %-24s HTTP %s\n" "$f" "$code"
  [ "$code" = "200" ] || FAIL=1
done

if [ "$FAIL" = "0" ]; then
  echo ""
  echo "✅ 上传完成，全部文件可访问"
  echo "   OSS 域名: https://$BUCKET.$REGION_HOST/"
  echo "   如已绑定域名：https://tecshin.com/"
else
  echo ""
  echo "⚠️ 部分文件校验未通过，请检查上面的输出"
  exit 1
fi
