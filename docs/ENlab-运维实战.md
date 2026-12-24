# ENlab 运维实战｜从第一次提交到生产回滚

**练习环境**：Mac 终端、GitHub 私有仓库、全新 Ubuntu 24.04 LTS VPS、SSH 22、独立子域名。先用练习机，别在已有网站上直接重跑初始化。以下命令按章节顺序执行；出现报错就停下，先查第 9 节。所有示例 IP 和域名都要换成自己的。

**毕业标准**：你能用一条提交改变浏览器标签页，在公网查出这次提交的编号，回退到旧版，再通过 Git 修正主分支。第一次做完 1–5 节，第二次做 6–8 节。以后日常发布看第 7 节。

| 名词 | 在这个项目里做什么 |
|---|---|
| Git / GitHub | 本地记录每次修改 / 远端保存代码并审查合并 |
| SHA | 一次提交的完整编号，示例脚本用它命名压缩包和版本目录 |
| CI | 推送 main 或提交 PR 后，自动测试、打包，失败不发布 |
| CD | 手动点一次 Run workflow，测试通过后自动上传、切换、检查。这叫持续交付 |
| Docker / Compose | Docker 跑 Caddy；Compose 记录镜像、端口、挂载和重启策略 |
| Caddy | 负责 HTTPS、登录和静态文件。页面脚本在浏览器运行，无需在 VPS 上跑 Node |
| DNS | 把你输入的域名指到 VPS。HTTPS 证书证明访问的域名并加密传输 |

浏览器 → DNS 找 IP → VPS 443 → Caddy 验证密码 → /srv/current → 对应版本的 index.html。部署时只切换 current 指向，不重启容器；已打开的网页需要刷新。

**边界**：此教程使用项目原有 Docker 包，但首次安装会把站点根目录改为 /srv/current。后续不要混用旧手册的整目录替换方式。全站共用 enlab 账号，登录者均能打开管理页。#/admin 中 # 后面的内容不会发给服务器。课程、资料和进度存在各浏览器本地，换域名、设备或浏览器不会同步；代码回滚也不会恢复学习数据。准备多人使用前需要另做服务端用户、权限和存储。

## 1 · Mac 上跑通网站和测试

打开终端。若使用配套源码 ZIP，先解压，在下方用解压出来的 english-lab 路径。不要在 deliverables 的旧预览副本里改代码。

```bash
cd "/Users/Ryan/Documents/ChatGPT/English/english-lab"
pwd
ls index.html scripts/package.py ops/release.sh ops/enlab.yml
git --version
node -v
python3 --version
ssh -V
python3 -m http.server 8010 --bind 127.0.0.1
```

打开 http://127.0.0.1:8010/#/home ，试一下切换主题、课程和资料。Ctrl+C 停止。缺 Git 可运行 xcode-select --install；缺 Node 安装 [Node LTS](https://nodejs.org/)，缺 Python 安装 [Python 3](https://www.python.org/downloads/)。本项目不用 npm install。

```bash
for t in tests/*.cjs; do node "$t" || break; done
python3 scripts/package.py
unzip -tq ../deliverables/Type-Learn-static-site.zip
unzip -l ../deliverables/ENlab-Docker.zip
```

逐项确认没有失败。Docker 包供首次安装；static-site 是每次更新的文件；complete-source 包含源码、测试和手册，不要放进网站根目录。打包脚本只收集根目录指定后缀的静态文件，新增子目录或新后缀要同时调整打包和 release.sh 校验。不要把私人 JSON、文本、密钥放进源码根目录。

## 2 · Git：建立第一个可恢复版本

**Mac，源码根目录。** GitHub 右上角 + → New repository → 名称 enlab → Private → 不勾选 README、License 或 .gitignore。用 [GitHub CLI](https://cli.github.com/) 登录，选择 GitHub.com → HTTPS → 浏览器授权。已有仓库先用 git remote -v 核对，跳过初始化和重复添加 origin。

```bash
gh auth login
gh auth setup-git
git init -b main
git config user.name "你的名字"
git config user.email "你的GitHub邮箱"
cat >> .gitignore <<'IGNORE'
.DS_Store
.env
.env.*
*.pem
*.key
*.zip
node_modules/
__pycache__/
IGNORE
git add .
git diff --cached --stat
```

检查清单内只有可共享的项目文件，没有账号、密码、原始资料。误加文件用 git rm --cached -- 文件名 取消跟踪，磁盘文件仍保留。把下一段的 YOURNAME 替换成 GitHub 用户名。

```bash
git commit -m "chore: 建立 ENlab 发布基线"
git remote add origin https://github.com/YOURNAME/enlab.git
git push -u origin main
git status
git rev-parse HEAD
```

应看到 working tree clean 和 40 位编号。git add 是挑选本次文件，commit 是保存本地快照，push 才是发送到 GitHub。**这时生产环境还没变。**

## 3 · VPS、域名和 SSH

1. 云厂商创建 Ubuntu VPS，选用自己的 SSH 公钥。Mac 用 cat ~/.ssh/id_ed25519.pub 查看公钥；如果没有，用 ssh-keygen -t ed25519 创建，已有文件不要覆盖。私钥不发给别人。
2. DNS 控制台添加 A 记录：主机名 learn，值为 VPS 公网 IPv4，TTL 自动。以下假设域名 learn.example.com。先用仅 DNS 模式，无 IPv6 不配 AAAA。云防火墙允许公网 TCP 80、443，22 先只允许自己公网 IP。不要开放 Docker API。
3. **Mac**：以下变量仅当前终端有效，新终端需要重新设置。首次 SSH 前在云控制台用 ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub 核实主机指纹。下文假设管理员为 ubuntu，有些厂商提供 root。

```bash
VPS=203.0.113.10
DOMAIN=learn.example.com
dig +short A "$DOMAIN"
dig +short AAAA "$DOMAIN"
ssh ubuntu@"$VPS"
```

**VPS 管理员**：确认域名指向这台机，80、443 没有服务在用。如果有 Nginx、宝塔或其他容器，先停在这里，改为由现有网关接入，不要强停其他网站。

```bash
cat /etc/os-release
sudo ss -ltnp '( sport = :80 or sport = :443 )'
df -h /
sudo apt update
sudo apt install -y ca-certificates curl unzip python3
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu noble stable" | sudo tee /etc/apt/sources.list.d/docker.list
sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
sudo docker compose version
sudo docker run --rm hello-world
```

以上安装段仅用于全新 Ubuntu 24.04（noble），已有 Docker 直接验版本。应出现 Hello from Docker!。其他系统见 [Docker 官方安装步骤](https://docs.docker.com/engine/install/ubuntu/)。镜像拉取失败先查网络和标签，别用来历不明的安装脚本。

**VPS 管理员**：创建普通发布用户，和能控制 Docker 的管理员分开。下方假设 ubuntu 的 authorized_keys 仅含你要授权的公钥，否则只复制自己的那一行。

```bash
sudo adduser --disabled-password --gecos "" deploy
sudo install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
sudo install -m 600 -o deploy -g deploy ~/.ssh/authorized_keys /home/deploy/.ssh/authorized_keys
sudo install -d -m 755 -o deploy -g deploy /home/deploy/enlab/site
sudo install -d -m 700 /opt/enlab
exit
```

## 4 · 首次发布：先放代码，再启动网关

**Mac，源码根目录**。确认 git status --porcelain 没有输出，重新测试打包。不要给未提交的代码贴上旧 SHA。

```bash
git status --porcelain
python3 scripts/package.py
SHA=$(git rev-parse HEAD)
scp ../deliverables/ENlab-Docker.zip ubuntu@"$VPS":~/
scp ops/release.sh deploy@"$VPS":enlab/release.sh
scp ../deliverables/Type-Learn-static-site.zip "deploy@$VPS:$SHA.zip"
ssh deploy@"$VPS" "bash ~/enlab/release.sh publish $SHA"
ssh ubuntu@"$VPS"
```

**VPS 管理员**。只从 Docker 包提取配置，网页已经在 deploy 用户目录。下面两处替换只做一次。把整个 site 挂载进去，里面的 current 才能实时切换。

```bash
sudo unzip -n ~/ENlab-Docker.zip compose.yaml Caddyfile env.example -d /opt/enlab
sudo -i
cd /opt/enlab
sed -i 's|./site:/srv:ro|/home/deploy/enlab/site:/srv:ro|' compose.yaml
sed -i 's|root \* /srv$|root * /srv/current|' Caddyfile
grep /srv compose.yaml Caddyfile
docker compose version
docker run --rm -it caddy:2.11.9-alpine caddy hash-password
```

输入两次新站点密码，输入时终端不显示字符。把密码放到密码管理器，复制完整哈希。若镜像标签不可用，对照 [Caddy 官方镜像](https://hub.docker.com/_/caddy) 选可用的固定 2.x 版本，同时更新 compose.yaml 和生成密码的命令。

```bash
umask 077
cp -n env.example .env
chmod 600 .env
nano .env
```

填两行，使用自己的域名和完整哈希。保留英文单引号避免美元符号被展开。Ctrl+O、Enter 保存，Ctrl+X 退出。

```dotenv
ENLAB_DOMAIN=learn.example.com
ENLAB_HASH='替换为完整哈希'
```

```bash
docker compose config -q
docker compose run --rm --no-deps caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
docker compose up -d
docker compose ps
docker compose logs --tail=50 caddy
exit
exit
```

前两项通过再启动。ps 应显示 Up。Caddy 自动申请并续期证书，保留 caddy_data 卷。不要执行 down -v。参考 [自动 HTTPS](https://caddyserver.com/docs/automatic-https) 和 [账号认证](https://caddyserver.com/docs/caddyfile/directives/basic_auth)。

## 5 · 公网验收：不要只看容器是绿色

**Mac**。下面最后一条输入站点密码，不是 SSH 密码。不要加 -k 跳过证书验证。

```bash
curl -I "http://$DOMAIN/"
curl -I "https://$DOMAIN/"
curl -fsS -u enlab "https://$DOMAIN/version.txt"
git rev-parse HEAD
```

依次应看到 308 跳转到 HTTPS、401 要求登录、两个相同的 SHA。用无痕窗口访问 https://你的域名/#/home ，输入 enlab 和站点密码，检查主题、资料、打字、管理页。新域名初次进入没有旧资料是正常的。记录时间、SHA、测试结果；保存一张正常页面截图作为基准。

## 6 · 第一次改代码：手动更新到生产

**Mac，源码根目录**。目标只修改浏览器标签标题，不影响学习数据。每次从最新 main 新开分支。

```bash
git switch main
git pull --ff-only
git switch -c practice/title-v2
python3 - <<'PY'
from pathlib import Path
p=Path('index.html')
s=p.read_text()
assert '<title>Type & Learn · 英语练习室</title>' in s
p.write_text(s.replace('<title>Type & Learn · 英语练习室</title>', '<title>ENlab · 运维练习 V2</title>'))
PY
git diff --word-diff
```

按 q 退出查看。按第 1 节本地预览并测试，确认标题。若改的是 app.js 或 home.css，记得同步调高 index.html 里对应文件的 ?v= 数值，避免浏览器使用旧资源。

```bash
git add index.html
git commit -m "feat: 更新练习室标签页标题"
git push -u origin practice/title-v2
```

GitHub 仓库 → Compare & pull request → 确认目标 main → Create pull request → Files changed 看差异 → Merge pull request → Confirm merge。此时远端代码已更新，**VPS 仍是旧的**。回到 Mac：

```bash
git switch main
git pull --ff-only
git status --porcelain
git log -1 --oneline
```

工作区干净再执行整个括号段。任一步失败即退出子终端，不会拿旧包继续传。以下只适合网页代码更新。

```bash
(
  set -eu
  : "${VPS:?请先设置 VPS}"
  test -z "$(git status --porcelain)"
  test "$(git branch --show-current)" = main
  for t in tests/*.cjs; do node "$t"; done
  python3 scripts/package.py
  SHA=$(git rev-parse HEAD)
  scp ../deliverables/Type-Learn-static-site.zip "deploy@$VPS:$SHA.zip"
  ssh deploy@"$VPS" "bash ~/enlab/release.sh publish $SHA"
  test "$(curl -fsS -u enlab "https://$DOMAIN/version.txt")" = "$SHA"
  echo "线上已匹配 $SHA"
)
```

刷新看到 V2。脚本先解压到临时目录，检查 HTML 引用和必要资源，再把 site/current 换到新版本，旧版记在 site/previous。重复发布相同 SHA 不会吃掉回滚点。**不要手改线上文件**，否则下一次发布会覆盖，且无法根据 Git 找回。

### 马上做一次回滚练习

```bash
ssh deploy@"$VPS" 'cd ~/enlab && ls -l site && bash release.sh rollback'
curl -fsS -u enlab "https://$DOMAIN/version.txt"
```

确认标题恢复旧版。rollback 会交换最近两个版本，再执行一次会切回 V2。首次只发布过一个版本时会拒绝回滚。需要指定更早版本，可查 ssh deploy@"$VPS" 'ls ~/enlab/site/releases'，确认对应 ~/完整SHA.zip 还在，再用 publish 完整SHA。**线上回滚不会修改 Git**。若 V2 真有缺陷，暂停发布，在最新 main 上新建修复分支，git log --oneline 找到出错的普通提交，执行 git revert 提交编号，再推送 PR。若是合并提交，优先在原 PR 页面点 Revert 创建反向 PR。不要对共享 main 强推。

## 7 · GitHub Actions：先自动测试，再手动批准上线

### 7.1 接入 CI

**Mac，源码根目录**。配套工作流放在 ops 下，默认不会启动。以下操作把它安装进仓库。

```bash
git switch main
git pull --ff-only
git switch -c ops/actions
mkdir -p .github/workflows
cp ops/enlab.yml .github/workflows/enlab.yml
git add .github/workflows/enlab.yml
git commit -m "ci: 自动测试打包，手动发布生产"
git push -u origin ops/actions
```

同第 6 节开 PR。点 Checks → build，展开 Test and package 看每条结果。绿色才合并。合并后 Actions → ENlab → 对应运行 → Artifacts 可下载 website，外层解压后才是 SHA.zip。正常 push 看到 deploy 为 skipped 是正确结果。以后修改正在运行的流程要改 .github/workflows 下的文件。打包脚本跳过隐藏目录，完整 Git 历史与已启用的工作流请以仓库为准。

### 7.2 给机器人单独的钥匙

**Mac**。只为本项目生成新密钥，遇到覆盖提示选 n。此专用密钥无口令，不能使用管理员私钥。发布用户不加入 docker 组，不授予 sudo。

```bash
ssh-keygen -t ed25519 -N '' -C enlab-actions -f ~/.ssh/enlab_actions
printf 'restrict %s\n' "$(cat ~/.ssh/enlab_actions.pub)" | ssh deploy@"$VPS" 'cat >> ~/.ssh/authorized_keys'
ssh -i ~/.ssh/enlab_actions -o IdentitiesOnly=yes deploy@"$VPS" 'whoami'
ssh-keyscan -t ed25519 "$VPS" > /tmp/enlab-hosts.txt
ssh-keygen -lf /tmp/enlab-hosts.txt
```

应显示 deploy。把指纹与第 3 节云控制台值逐字对照，匹配才继续。restrict 禁止转发和交互终端，但仍能以 deploy 执行命令。机器人需要从运行器访问 VPS 22；若只允许你的 Mac IP，优先使用有固定出口的受控运行器并将其 IP 加入白名单，或继续手动发布。不要为了跑通而关闭防火墙。自托管运行器若有内网权限，只用于受信的 deploy 作业，不执行外部 PR。

### 7.3 设置生产环境

GitHub → 仓库 Settings → Environments → New environment → production。若套餐允许，限制只从 main 部署，配置 Required reviewers；个人练习时确保有人能批准。若不支持环境密钥，不要把私钥写进 YAML，先用手动发布。建议保护 main 和工作流修改权限。

| 点击入口 | 名称 | 值 |
|---|---|---|
| Add environment secret | DEPLOY_KEY | Mac 执行 pbcopy < ~/.ssh/enlab_actions 后粘贴完整私钥，包含首尾行。只粘到 GitHub 密钥框，保存后清空剪贴板 |
| Add environment secret | KNOWN_HOSTS | 核对过的 /tmp/enlab-hosts.txt 全文，含 IP、算法、公钥 |
| Add environment variable | VPS_HOST | 第 3 节的公网 IPv4，不加用户名或协议 |
| Add environment variable | ENLAB_DOMAIN | 例如 learn.example.com，不带路径 |

### 7.4 每次更新的固定流程

1. Mac：切回 main → 拉取 → 新建分支 → 改代码 → 本地预览测试 → git add 指定文件 → commit → push。
2. GitHub：开 PR，看改动和 build，绿色后合并。生产仍未改变。
3. Actions → ENlab → Run workflow → 选择 main → Run workflow。此运行会重新测试并把**同一次运行**的构建产物交给 deploy。若有审批，Review deployments → production → Approve。
4. 核对 deploy 日志打印的 SHA。自动检查只证明 HTTPS 返回 401；再手动按第 5 节登录查 version.txt，与本次 Actions 的提交编号比较，实测关键页面。若发布后检查失败，生产可能已经切换，先查版本再决定回滚。
5. 记录：时间｜操作人｜旧 SHA｜新 SHA｜Actions 链接｜验证结果｜回滚点。不要并行操作手动发布和自动发布。

想练习合并即上线，可在练习机验证完以上流程后，把 deploy 的 if 改成下面一行，保留 production 环境保护。这样 push 到 main 和手动运行均会部署，PR 不会。实际生产建议保留人工触发，第三方 Actions 固定到审查过的完整提交 SHA。

```yaml
    if: github.event_name != 'pull_request' && github.ref == 'refs/heads/main'
```

参考：[GitHub 部署环境](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) · [手动运行](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow) · [构建产物](https://github.com/actions/upload-artifact)。

## 8 · 哪些改动需要重启 Docker？

| 改了什么 | 应该做什么 |
|---|---|
| HTML、样式、JS、词典 | 第 6 或 7 节发布静态包，无需重启 |
| ops/release.sh | 先测试，再备份 VPS 旧脚本，用第 4 节 scp 单独更新；静态包不含脚本 |
| .env、Caddyfile、compose.yaml | 管理员备份后改 /opt/enlab 的配置，保留第 4 节两处路径调整，验证再重建 |
| Caddy 版本 | 记录原镜像标签，改固定版本，先 pull，再验证重建。失败换回旧标签并重建 |

**VPS 管理员，使用 sudo -i 后执行**。只在更新网关时做，单机重建会短暂中断。备份包含哈希，只能放在管理员私有目录。

```bash
cd /opt/enlab
backup=$(mktemp -d /root/enlab-backup.XXXXXX)
cp .env compose.yaml Caddyfile "$backup/"
echo "$backup"
# 现在编辑配置；更新镜像版本时执行 docker compose pull
docker compose config -q
docker compose run --rm --no-deps caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
docker compose up -d --force-recreate
docker compose ps
docker compose logs --tail=60 caddy
```

校验失败不要执行 up。恢复时在同一终端运行 cp "$backup"/{.env,compose.yaml,Caddyfile} /opt/enlab/ 并重新校验、重建、验收。restart 不会应用新的环境变量。每周检查 df -h /、du -sh /home/deploy/enlab/site/releases、docker system df；版本包和目录不会自动清理。保留当前、上一版及最近可用包，先核对链接再归档。加密异机保管配置、恢复资料和证书卷备份，定期在练习机验证恢复。浏览器里的原始资料另存，不能靠 VPS 快照恢复。

## 9 · 故障排查：先定位哪一层坏了

| 看到什么 | 先查什么 | 处理 |
|---|---|---|
| git push 被拒 | git remote -v、git status、gh auth status | 核对权限和远端，拉取最新分支，不用强推 |
| Actions 没有 Run workflow | 默认分支的 .github/workflows/enlab.yml | 合并工作流到默认分支，确认 Actions 已启用 |
| CI 红色 | 第一条失败步骤的日志 | 本地重跑对应 node tests/文件名.cjs，修复后再推 |
| SSH 超时 / Permission denied | 22 入站来源、用户、私钥是否对应、authorized_keys 权限 | 区分网络超时和密钥拒绝；主机指纹变更先向云控制台核实 |
| HTTPS 超时或证书错误 | dig A/AAAA、ss 监听、云防火墙、Caddy 日志 | 修复 DNS 或 80/443，别关闭证书校验 |
| 未登录返回 200 | 核对域名、代理缓存、basic_auth | 暂停公网开放，恢复认证再验收 |
| 登录后 404 | sudo docker compose exec caddy ls -l /srv/current/index.html | 在 /opt/enlab 检查挂载和 current 相对链接 |
| 还是旧版 | 对比 version.txt 和 Actions SHA | 不一致查发布日志；一致则强制刷新，核对资源版本号，不要清除学习数据 |
| 新版白屏 | 浏览器开发者工具 Console、Network | 记录首个报错，回滚，修复后重新发布 |

**最后三个练习**：在练习分支临时让一个测试失败，观察 PR 拦截；在练习机连续发布两个版本并回滚，比较 SHA；重启练习机后检查容器是否自动恢复、HTTPS 和登录是否正常。每次写下预期、实际结果、恢复步骤，能独立完成就掌握了这条发布链。
