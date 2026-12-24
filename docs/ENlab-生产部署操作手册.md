# ENlab 生产部署操作手册

**适用架构：个人或小团队的私有静态站｜Mac 发布端 · GitHub Actions · Ubuntu 24.04 LTS · Docker Compose · Caddy**

第一次部署按 01 → 08 顺序操作。日常网页更新直接看 09；事故先看 10；配置和镜像升级看 11。本文使用独立预发布机和生产机，每台机器仅运行这一套站点。若只有一台 VPS，可先把它当预发布机练习，不要用真实用户的站点试错。

> **生产发布的判据**：同一份压缩包先通过预发布验收，再经批准进入生产。外网访问的证书可信，匿名请求被拒，登录后返回目标版本和真实页面，关键操作正常，旧版本可恢复。只看到 Actions 绿色或 Docker 显示 Up，不算交付完成。

## 01｜先决定这套架构能不能用

| 先确认 | 为什么 | 哪些情况必须暂停 |
|---|---|---|
| 访问者都是可信用户 | Caddy 只有一个共享账号 enlab。浏览器地址里的 #/admin 不会传给服务器 | 需要公开注册、按角色隔离后台或逐人审计时，要先做服务端鉴权 |
| 学习记录仍由使用者自己保管 | 静态包没有数据库，课程、资料、错题和进度存在浏览器；不同域名不共享 | 不能承诺跨设备同步、集中备份或靠回滚代码恢复资料 |
| 接受单机故障和维护中断 | current 切换只替换网页文件，VPS 或网关故障仍会停站 | 要求高可用时，需要多节点和负载均衡方案 |
| 两台空白主机、独立域名 | 本文独占 80/443，Compose 项目名固定为 enlab | 已有宝塔、Nginx、同名容器或正在用的域名，先做迁移设计，不能直接覆盖 |

**拓扑。** 代码从 Mac 经分支、PR、受保护的 main 进入 CI。CI 生成网站 ZIP。发布人从指定运行下载一次，经 SSH 先发预发布，再发生产。浏览器 → HTTPS → Caddy → /srv/current → releases/提交号。两台机器的域名、密码、证书、版本指针互相独立。

**为什么选人工批准的持续交付？** 个人 VPS 通常只允许固定管理 IP 访问 SSH。这里让 GitHub 自动测试和构建，让受信 Mac 执行受控发布，不把 VPS 私钥交给通用运行器，也不用为自动化扩大 22 端口范围。原 ops/enlab.yml 的手动运行会重新打包且只测匿名 401，本手册只安装它的 build 作业。不要同时开两条生产发布通道。

### 开工前填一张变更单

```text
变更单号 / 日期与时区：
操作人 / 复核人 / 允许发布的时间窗：
仓库 / PR / 影响页面 / 是否改变浏览器数据结构：
预发布 IP、域名：                   生产 IP、域名：
生产旧 SHA / 旧包 SHA256 / 已验证的恢复位置：
候选 SHA / GitHub Run ID / 候选 ZIP SHA256：
预发布证据 / 生产批准人及时间：
上线后匿名状态 / 登录版本 / 业务检查 / 观察结果：
失败阈值 / 恢复操作 / 恢复后版本及时间：
```

一人练习可自审并标记“演练”；团队生产由另一人复核。约定发布窗口内只有一人操作。认证失效、证书异常、版本不符、首页白屏或核心练习不可用，都应停止发布。首次上线没有旧版，预先确定撤站方法。

## 02｜准备终端和 Git 基线

### 2.1 分清在哪台机器执行

**做什么 · Mac**：解压配套源码，找到同时含 index.html、ops、scripts、tests 的 english-lab。以下路径和示例值都要换成真实值。开两个终端：A 保持在 Mac，B 用于 SSH。所有 `Mac` 命令在 A 执行。每次新开 A 重新设置变量。

```bash
cd "/Users/Ryan/Documents/ChatGPT/English/english-lab"
export REPO=YOURNAME/enlab
export STG=192.0.2.10
export PROD=192.0.2.20
export STG_DOMAIN=stage.example.com
export PROD_DOMAIN=learn.example.com
export STORE="$HOME/enlab-releases"
mkdir -p "$STORE"
chmod 700 "$STORE"
pwd
ls ops/{release,promote}.sh ops/enlab.yml scripts/package.py
git --version
gh --version
node -v
python3 --version
```

**为什么**：源码目录不是旧预览副本；发布档案放在仓库外，避免包和凭证再次被打包。上面 IP 为文档专用，不能直接部署。缺少工具先安装 [GitHub CLI](https://cli.github.com/)、[Node LTS](https://nodejs.org/) 和 Python 3。遇到命令报错先停下，不要整篇粘贴执行。

### 2.2 建立私有仓库

**做什么 · Mac**：先运行 `git rev-parse --show-toplevel`。若已在仓库，确认根目录就是 english-lab，检查 `git remote -v` 后跳过初始化。首次新建时，在 GitHub → New repository → enlab → Private，不初始化 README。以下假设远端为空。

```bash
gh auth login
gh auth setup-git
git init -b main
git config user.name "你的名字"
git config user.email "你的提交邮箱"
git remote add origin "https://github.com/$REPO.git"
cat >> .gitignore <<'IGNORE'
.env
.env.*
*.pem
*.key
*.zip
.DS_Store
node_modules/
__pycache__/
IGNORE
```

**为什么**：独立仓库明确哪些文件归 CI 管。gitignore 不会移除已经跟踪的秘密；scripts/package.py 也不会读取 gitignore。检查根目录的 JSON、TXT、JS 等，私人资料不能放进去。若密钥曾推送，先撤销、轮换，再处理历史。

### 2.3 只启用构建与测试

**做什么 · Mac**：检查 `ls -la .github/workflows`；首次无目录正常。已有生产工作流时先审查、停用旧发布入口。以下命令从配套示例截取构建作业，并在日志里记录 ZIP 的 SHA256，拒绝覆盖同名文件。

```bash
mkdir -p .github/workflows
python3 - <<'PY'
from pathlib import Path
src=Path("ops/enlab.yml").read_text()
assert "\n  deploy:" in src
build=src.split("\n  deploy:",1)[0]
needle='          unzip -tq "$GITHUB_SHA.zip"'
assert needle in build
with Path(".github/workflows/enlab.yml").open("x") as f:
    f.write(build.replace(needle,needle+'\n          sha256sum "$GITHUB_SHA.zip"')+'\n')
PY
cat .github/workflows/enlab.yml
```

**为什么**：PR 和 main 自动检查，只有通过审查的 main 推送产物能进入生产。整个 CI 不需要 SSH 或网站密码。正式启用前，到官方 [checkout](https://github.com/actions/checkout) 和 [upload-artifact](https://github.com/actions/upload-artifact) 的 Releases 选受支持的版本，打开对应提交复制完整 40 位 SHA，将 YAML 两处 `@v4` 替换为各自审核过的 `@完整SHA`，旁注版本。不能用同一个 SHA。固定动作代码可避免标签变化。若要严格复现构建，还需固定运行器和工具版本；本流程依靠同一成品晋级，不假设重建结果相同。

```bash
git add .
git diff --cached --stat
git diff --cached -- .github/workflows/enlab.yml
```

确认没有私密文件、没有 deploy 作业，才执行：

```bash
git commit -m "chore: 建立生产发布基线与构建检查"
git push -u origin main
gh run list --workflow enlab.yml --branch main --limit 5
```

**验收**：GitHub → Actions → ENlab → build，确认 tests 全部通过，Artifacts 有 website。Settings → Rules → Rulesets，保护 main：要求 PR、build 成功、禁止强推和删除，团队要求至少一人审批。若私有仓库套餐不支持这些规则，记录缺口并限制写权限，不能把手工约定视为系统强制。

## 03｜主机初始化：先预发布，后生产

以下 03–07 每台机器各做一次。先完整跑通预发布，第 08 节审批后再操作生产。示例假设云厂商提供 ubuntu 管理员、SSH 22 和 sudo。

### 3.1 建主机、限制入口、核对身份

1. **云控制台**：创建 Ubuntu 24.04 LTS 主机，添加自己的 SSH **公钥**。确认网页救援控制台可用，开启系统盘快照。原因：防火墙或 SSH 配错时仍能救援。
2. **安全组**：TCP 22 只允许发布端固定公网 IP/32 或可信 VPN，TCP 80、443 对外开放。只为实际使用的 IPv6 配规则。不暴露 Docker API。原因：容器发布的端口可能不经过预期的主机防火墙规则，先在云侧限制。
3. **DNS**：添加 stage 的 A 记录到预发布 IPv4，首次生产时再添加 learn 到生产 IPv4。仅启用 DNS 解析，IPv6 未准备好就不加 AAAA。若域名已在服务，先保留原解析、TTL 和旧机器，另行制定切流计划。
4. **云控制台终端**：运行 `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`，记录指纹。原因：首次连接要确认对方身份，不能只凭 IP 接受陌生主机。

**Mac A**：

```bash
IP="$STG"
DOMAIN="$STG_DOMAIN"
printf '即将操作 %s → %s\n' "$DOMAIN" "$IP"
dig +short A "$DOMAIN"
dig +short AAAA "$DOMAIN"
ssh -o HostKeyAlgorithms=ssh-ed25519 ubuntu@"$IP" 'hostname; whoami'
```

核对 A 记录只有目标 IP、AAAA 无错误、指纹与控制台一致才输入 yes。若首次使用私人密钥需要口令，先 `ssh-add ~/.ssh/id_ed25519`。B 终端另行执行 `ssh ubuntu@实际IP`。下文 B 一直使用此会话，切换机器先退出再重新登录。

### 3.2 检查操作系统、端口、容量

**B · ubuntu**：

```bash
hostname
cat /etc/os-release
df -h /
free -h
timedatectl status
sudo ss -ltnp '( sport = :80 or sport = :443 )'
sudo apt update
sudo apt upgrade
test -f /var/run/reboot-required && echo "需安排重启"
```

**为什么**：检查是否登错机器、时钟是否同步、磁盘是否够放新旧两版和日志、端口是否冲突。审阅升级清单。提示重启时，仅在新机或维护窗口执行 `sudo reboot`，重连再查。已有 Docker 先查 `sudo docker ps -a` 和 `sudo docker compose ls`，有同名项目就停止。

### 3.3 安装 Docker 与 Compose

**B · ubuntu，仅全新 noble 主机**。已有可用 Docker Engine 与 Compose 插件就跳到验收。先装下载工具和签名公钥，用独立签名范围验证 Docker 软件包。

```bash
sudo apt install -y ca-certificates curl unzip python3 util-linux
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu noble stable" | sudo tee /etc/apt/sources.list.d/docker.list
sudo apt update
apt-cache policy docker-ce
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
sudo docker version
sudo docker compose version
sudo docker run --rm hello-world
```

**验收**：软件源来自 download.docker.com，Client、Server 都能显示，示例容器正常退出。记录版本，两机保持一致。安装问题参照 [Docker Ubuntu 官方文档](https://docs.docker.com/engine/install/ubuntu/)，不要直接运行陌生一键脚本。

### 3.4 分离发布和网关管理权限

**B · ubuntu**：以下只在首次创建账号时执行。deploy 只能管理网页目录，管理员负责容器和密钥。不要把 deploy 加入 docker 或 sudo 组。

```bash
sudo adduser --disabled-password --gecos "" deploy
sudo install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
sudo install -d -m 755 -o deploy -g deploy /home/deploy/enlab/site
sudo install -d -m 700 /opt/enlab
id deploy
```

**Mac A**：以下仅写入自己的公钥，先确认公钥对应本机可用私钥。使用独立密钥时替换路径并加入 ssh-agent。SSH 仍需经过受信管理网络。

```bash
ssh-keygen -lf ~/.ssh/id_ed25519.pub
scp ~/.ssh/id_ed25519.pub "ubuntu@$IP:enlab.pub"
ssh -t "ubuntu@$IP" 'sudo install -m 600 -o deploy -g deploy enlab.pub /home/deploy/.ssh/authorized_keys'
ssh -o BatchMode=yes "deploy@$IP" 'whoami; test -w ~/enlab/site && echo writable'
```

**验收**：看到 deploy 和 writable。此 install 会替换目标文件，仅供新用户初始化；已有用户应逐行复核并追加。保留现有管理员会话，另开一个窗口验证管理员仍能登录，再收紧密码登录策略，防止锁在服务器外。

## 04｜选定唯一的构建产物

### 4.1 锁定提交和流水线

**Mac A，源码根目录**：

```bash
git switch main
git pull --ff-only
git status --porcelain
SHA=$(git rev-parse HEAD)
echo "$SHA"
gh run list -R "$REPO" --workflow enlab.yml --branch main --event push --commit "$SHA"
```

**为什么**：PR 测试可能运行的是临时合并提交；发布只认 main 的 push 事件。工作区有未保存改动就先处理。把下方数字换成刚才记录的成功运行 ID。

```bash
RUN=123456789
gh run view "$RUN" -R "$REPO" --json headSha,headBranch,event,conclusion,url
gh run view "$RUN" -R "$REPO" --log | grep -F "$SHA.zip"
DIR="$STORE/$SHA/$RUN"
mkdir -p "$DIR"
gh run download "$RUN" -R "$REPO" -n website -D "$DIR"
ZIP="$DIR/$SHA.zip"
unzip -tq "$ZIP"
unzip -Z1 "$ZIP"
shasum -a 256 "$ZIP"
```

**验收**：headSha 等于 SHA、headBranch 为 main、event 为 push、conclusion 为 success。目录已存在时核对原档，不能覆盖旧证据。ZIP 根层应有 index.html、app.js、home.css，无 .env、源码包、测试目录。复制 **CI 日志中静态 ZIP 的 64 位摘要**，不要用 GitHub 外层 artifact 的摘要。

```bash
DIGEST=替换为CI日志中的64位摘要
printf '%s  %s\n' "$DIGEST" "$SHA.zip" > "$DIR/SHA256SUMS"
(cd "$DIR" && shasum -a 256 -c SHA256SUMS)
git archive "$SHA" deploy/docker ops/release.sh ops/promote.sh | tar -x -C "$DIR"
```

看到 OK 才继续。保存这份目录到受控的异机备份；CI 示例产物只保留 14 天。摘要用来发现传输或选包错误，不能替代可信构建和代码审查。`git archive` 取出同一提交的配置和脚本，避免用本地未提交的版本。

### 4.2 发布前最后核对

**Mac A**：打印目标、版本、摘要，和变更单逐项对读。第一次部署才安装服务器脚本。它读取 /home/deploy/提交号.zip 并维护相对链接；日常发网页不更新脚本。

```bash
printf '目标=%s 域名=%s 提交=%s 摘要=%s\n' "$IP" "$DOMAIN" "$SHA" "$DIGEST"
scp "$DIR/ops/release.sh" "deploy@$IP:enlab/release.sh"
ssh "deploy@$IP" 'bash -n ~/enlab/release.sh; ls -la ~/enlab/site'
bash "$DIR/ops/promote.sh" "$IP" "$ZIP" "$DIGEST" empty
ssh "deploy@$IP" 'ls -l ~/enlab/site; cat ~/enlab/site/current/version.txt'
```

**为什么**：empty 表示预期首次上线。助手脚本核对本机摘要、上传临时文件、获取发布锁、检查服务器是否仍是预期版本、复核摘要，再调用 release.sh。后者检查资源、解压到新目录，最后替换链接。中途失败先检查 current，不要假设没发生切换。并发发布和回滚必须由值班人串行安排。

**通过条件**：current → releases/目标SHA，version.txt 为目标 SHA。首次没有 previous 属正常。此时只是网站文件就位，尚未启动 HTTPS。

## 05｜配置网关和自动 HTTPS

### 5.1 只交给管理员管理配置

**Mac A**：

```bash
scp "$DIR/deploy/docker/"{compose.yaml,Caddyfile,env.example} "ubuntu@$IP:~/"
```

**B · ubuntu**：先用 hostname 确认是同一台机器，检查 /opt/enlab 为空。然后切换到管理员环境。

```bash
hostname
sudo ls -la /opt/enlab
sudo install -m 600 compose.yaml Caddyfile env.example /opt/enlab/
sudo -i
cd /opt/enlab
sed -i 's|\./site:/srv:ro|/home/deploy/enlab/site:/srv:ro|' compose.yaml
sed -i 's|root \* /srv$|root * /srv/current|' Caddyfile
grep /srv compose.yaml Caddyfile
```

**为什么**：原 Docker 包直接服务 /srv，版本化发布必须改为 /srv/current，且只读挂载整个 site。只挂载 current 可能让容器继续读旧目录。**期望**：Compose 是 /home/deploy/enlab/site:/srv:ro，Caddy 是 root * /srv/current。结果不符先修正，不要启动。

### 5.2 固定镜像，生成独立站点密码

**B · root，/opt/enlab**：

```bash
IMAGE=$(awk '/^    image:/{print $2}' compose.yaml)
echo "$IMAGE"
docker pull "$IMAGE"
docker image inspect "$IMAGE" --format '{{index .RepoDigests 0}}'
```

核实是官方 caddy，记录输出的 caddy@sha256:…，用 `nano compose.yaml` 把 image 行替换成完整摘要引用。生产沿用预发布验证过的摘要，不能只相信相同标签。若标签不可用，暂停并在预发布选定可下载的官方版本重新验收。以下命令读取刚固定的引用。

```bash
IMAGE=$(awk '/^    image:/{print $2}' compose.yaml)
docker run --rm -it "$IMAGE" caddy hash-password
umask 077
cp -n env.example .env
chmod 600 .env
nano .env
```

按提示输入两遍随机长密码，密码管理器分别保存两套环境的密码。在 nano 中写入两行，替换示例，保留英文单引号。Ctrl+O → Enter 保存，Ctrl+X 退出。

```dotenv
ENLAB_DOMAIN=stage.example.com
ENLAB_HASH='这里放完整的bcrypt哈希'
```

**为什么**：域名决定证书和路由，不能写协议或路径。单引号保护哈希里的美元符号。不要把 .env 或展开后的 docker compose config 输出发到日志、工单或 Git。能控制 Docker 的账号可读取容器环境，因此管理员必须受限。

### 5.3 先校验，再启动

**B · root**：每条成功才执行下一条。

```bash
docker compose config -q
docker compose run --rm --no-deps caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
docker compose up -d
docker compose ps
docker compose logs --tail=60 caddy
docker compose exec -T caddy cat /srv/current/version.txt
```

**为什么**：第一条检查 Compose，第二条检查 Caddy，最后一条确认容器实际读到了正确挂载。证书签发另需 DNS 和公网端口正常。首次签发有等待时间，先看日志，勿频繁重建。保留 caddy_data 卷，禁止用 down -v 排障。参考 [Caddy HTTPS](https://caddyserver.com/docs/automatic-https)、[认证配置](https://caddyserver.com/docs/caddyfile/directives/basic_auth)。

## 06｜从外网验收，不能只看容器

**Mac A，最好再用手机蜂窝网络复核一次**。在管理终端以外验证才能覆盖公网 DNS、防火墙、证书和认证。所有 curl 都保留证书校验；使用 -u enlab 时在提示符输入站点密码。

```bash
curl -sSI --max-time 15 "http://$DOMAIN/"
curl -sSI --max-time 15 "https://$DOMAIN/"
curl -sSI --max-time 15 "https://$DOMAIN/version.txt"
curl -fsS --max-time 15 -u enlab "https://$DOMAIN/version.txt" -o "$DIR/$DOMAIN.version"
diff -u <(echo "$SHA") "$DIR/$DOMAIN.version"
curl -fsS --max-time 15 -u enlab "https://$DOMAIN/" -o "$DIR/$DOMAIN.html"
unzip -p "$ZIP" index.html | cmp - "$DIR/$DOMAIN.html"
```

| 检查 | 合格信号 | 为什么 |
|---|---|---|
| HTTP → HTTPS | 308，Location 指向同一域名 HTTPS | 排除跳错站、明文提供内容 |
| 未登录首页、版本文件 | 均为 401，带 WWW-Authenticate | 验证保护覆盖全站；匿名 200 要立即停止对外服务 |
| 登录版本、首页文件 | curl 成功，diff 与 cmp 无差异 | 排除认证正常但实际是旧页面、错误挂载或空站 |
| 无痕窗口访问 /#/home | 登录成功，浏览器未报警 | 排除旧缓存和已保存的凭证 |
| 业务冒烟 | 用测试资料进入课程、打字、提交、切换题目；检查资料预览和错题本 | HTML 正确也可能有 JS 报错、资源 404 或外部依赖失败 |

开发者工具 → Network 勾选 Disable cache 后刷新，检查 JS/CSS/词典请求；Console 查看首个异常。另用保留旧版本缓存的测试浏览器刷新，确认老用户能升级。不要清除真实用户的站点数据。生产只用授权的测试样本。截图和日志去除个人资料、Cookie、Authorization。

## 07｜上线前验证可恢复性

**仅预发布机**：首次没有上一版。通过第 09 节的小改动产生第二个真实 main 构建，依第 04.1 节取包，再按 09.2 发布到预发布。记下 A、B 两个 SHA。执行第 10 节回滚，确认外网从 B 恢复到 A。然后重新发布 B，再验收。不要为测试故意破坏生产。

**首次生产前**：在预发布 B 终端的 root 会话执行 `systemctl is-enabled docker`，确认 enabled。安排重启测试：先核实主机名，在预发布执行 `reboot`，等待 SSH 恢复，检查 `sudo docker ps` 并重做第 06 节。原因：确保自动重启策略、挂载和证书数据实际可用。若恢复失败，不批准生产。

## 08｜首次生产切入

1. **复核人**：核对变更单、目标 SHA、运行 ID、摘要、镜像引用、预发布结果、撤站责任人。批准后冻结本次成品，不能临时追加代码。
2. **Mac A**：保留 SHA、DIR、ZIP、DIGEST，切换 `IP="$PROD"` 和 `DOMAIN="$PROD_DOMAIN"`。打印变量核对，关闭预发布 SSH 会话。原因：防止两台机器用反。
3. **生产新机**：重复第 03 节，跳过 04.1 的下载，直接用同一份 ZIP 执行 04.2 和 05。将 .env 设为生产域名和独立密码。首次配置后做第 06 节。
4. **观察**：建议 15 分钟，开始、中间、结束各检查一次 HTTPS 和关键页面。在生产 B 的 /opt/enlab 查看 `docker compose logs --since=15m caddy` 和 `docker compose ps`。Caddy 当前默认日志是服务日志，不包含完整请求统计。遇到失败按第 10 节。
5. **交接**：记录上线时间、实际 SHA、验收截图和负责人。妥善保存配置、已验收包和密码管理器条目。首次若必须撤站，B 里先核实 hostname 和项目，再在 /opt/enlab 执行 `docker compose stop caddy`，确认公网不再提供页面；修复后 `docker compose up -d` 并重新验收。仅适用本文专用主机。

## 09｜日常发布：例如调整首页样式

### 9.1 开发 → Pull Request → 构建

**Mac A，源码根目录**：

```bash
git switch main
git pull --ff-only
git status --short
git switch -c fix/home-spacing
```

先确认干净，再用编辑器修改 home.css，并调高 index.html 里 home.css?v= 后的版本号。原因：网关只给入口配置 no-cache，浏览器可能继续使用旧 CSS。当前文件名并非内容哈希，切换瞬间已经打开的旧页面可能请求新资源；跨版本修改保持兼容，破坏性变化安排维护窗口。

```bash
python3 -m http.server 8010 --bind 127.0.0.1
```

访问 http://127.0.0.1:8010/#/home ，检查昼夜主题、窄屏和原功能，Ctrl+C 停止。测试出现错误就不要提交。

```bash
( set -e; for t in tests/*.cjs; do node "$t"; done )
git diff --check
git add home.css index.html
git diff --cached --stat
git diff --cached --word-diff
git commit -m "fix: 调整首页资料卡间距并更新样式版本"
git push -u origin fix/home-spacing
gh pr create --base main --title "调整首页卡片间距" --body "范围：首页样式。验证：昼夜主题、窄屏、项目测试。回退：恢复旧静态包。"
```

GitHub → Pull requests → Files changed 复核范围 → Checks 全绿 → 审批 → 合并。然后执行 **04.1**，拿合并后的 main 产物。不要上传本地重新生成的 ZIP。若主分支已前进，核对合并记录并选择获批 SHA，不能默认最新就是要发的版本。

### 9.2 预发布 → 审批 → 生产

**Mac A**：先选择预发布。首次生产尚未建立时，只做预发布。

```bash
IP="$STG"
DOMAIN="$STG_DOMAIN"
printf '目标 %s (%s) 候选 %s\n' "$DOMAIN" "$IP" "$SHA"
ssh "deploy@$IP" 'cat ~/enlab/site/current/version.txt; df -h ~/enlab'
curl -fsS -u enlab "https://$DOMAIN/version.txt"
```

两个旧版本必须相同，且与上次成功记录一致。确认旧 ZIP 和摘要可恢复，磁盘有余量。将旧版本手动填入 OLD；不要直接把未知的线上版本自动当成已批准基线。

```bash
OLD=替换为确认过的旧版40位SHA
printf '%s -> %s\n' "$OLD" "$SHA"
bash "$DIR/ops/promote.sh" "$IP" "$ZIP" "$DIGEST" "$OLD"
ssh "deploy@$IP" 'ls -l ~/enlab/site; cat ~/enlab/site/current/version.txt'
```

**验收**：current 是新 SHA，previous 是 OLD；完成第 06 节。预发布失败时停在这里，修复走新 PR。通过后审批人核对包摘要和变更窗口。**生产仅切换下面两行，再从上方打印目标开始执行，重新读取生产自己的 OLD，不能复用预发布 OLD**。

```bash
IP="$PROD"
DOMAIN="$PROD_DOMAIN"
```

重复第 06 节及第 08 节观察和交接。普通网页更新不需要 git pull 到 VPS、不需要重启 Docker，不改 .env。若改了网关或脚本，走第 11 节。

## 10｜事故操作卡

### 10.1 先判断生产是否真的切换

**Mac A**：暂停后续发布，通知相关人员，记录时间、目标、报错。核实 IP 与域名。上传失败、SSH 断开或 CI 报红都不能证明旧版仍在运行。

```bash
printf '%s %s\n' "$IP" "$DOMAIN"
ssh "deploy@$IP" 'cd ~/enlab/site && ls -l && cat current/version.txt && cat previous/version.txt'
curl -fsS -u enlab "https://$DOMAIN/version.txt"
```

| 现象 | 处理 |
|---|---|
| current 仍为已知旧版 | 不执行 rollback，检查包校验、权限、空间和上传错误 |
| current 为坏版本，previous 是变更单旧版 | 走 10.2 |
| 服务器版本正确，公网版本不同 | 核对 A/AAAA、代理缓存、容器挂载，不要盲目反复发包 |
| 401 消失、认证被绕过 | 先停止专用网关或限制公网入站，核对 Caddy 和代理配置，必要时轮换凭证 |
| HTTPS 失败，SSH 正常 | 查系统时钟、DNS、80/443、网关日志、证书卷；代码回退通常无效 |
| 首发无 previous | 按 08 撤站，或从已批准档案恢复，不能执行双版本回滚 |

### 10.2 带版本保护的回滚

把 BAD 和 GOOD 填成事故现场当前坏版本及已验证的上一版。以下命令同时使用发布助手的锁，并在切换前核对两端版本。只允许本手册流程操作，不要并发手动运行 release.sh。

```bash
BAD=替换为当前错误版本SHA
GOOD=替换为已验证上一版SHA
ssh "deploy@$IP" "bash -s -- $BAD $GOOD" <<'REMOTE'
set -eu
cd ~/enlab
exec 8>.promotion.lock
flock -n 8
test "$(cat site/current/version.txt)" = "$1"
test "$(cat site/previous/version.txt)" = "$2"
bash release.sh rollback
test "$(cat site/current/version.txt)" = "$2"
REMOTE
curl -fsS -u enlab "https://$DOMAIN/version.txt"
```

**成功标准**：公网输出 GOOD，使用旧包和旧 SHA 重做 06。rollback 是交换指针，执行两次会再次上线坏版本。上一版不可用时，从归档找到已验证的旧 ZIP、摘要，用 09.2 的 promote.sh 指向旧包，预期当前版本填事故时的实际 SHA。不要把网页回滚等同于浏览器数据回退。

**收尾**：生产指针回退不改变 Git。到出错 PR → Revert → 新 PR，或开修复分支对普通提交执行 `git revert 提交号`。测试和审查后重新走完整发布流程。复盘记录触发因素、发现时间、恢复耗时和需要补的测试。

## 11｜网关、镜像与发布脚本变更

**场景**：改登录密码、更新 Caddy、变更端口或挂载。先预发布后生产，单机重建有短暂停机。以下在目标 B 的 root 执行。

```bash
hostname
cd /opt/enlab
umask 077
BACKUP=$(mktemp -d /root/enlab-config.XXXXXXXX)
cp .env compose.yaml Caddyfile "$BACKUP/"
echo "$BACKUP"
docker compose images
docker compose ps
```

记录备份路径和原镜像摘要。仅修改本次批准项。密码轮换重复 05.2 生成哈希；镜像升级先 pull 经审查的新摘要，保留旧镜像。不要用源码模板直接覆盖生产挂载。

```bash
docker compose config -q
docker compose run --rm --no-deps caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
docker compose up -d --force-recreate
docker compose ps
docker compose logs --tail=60 caddy
```

每步成功才继续。重建是为了应用新的环境变量和挂载，restart 不会重新读取全部配置。重做 06。若失败，确认备份路径后执行 `cp "$BACKUP"/{.env,compose.yaml,Caddyfile} /opt/enlab/`，重复校验、重建和外网验收。若原因是密码泄漏，不得恢复已泄漏凭证。

**只改 release.sh 时**：Mac 将候选文件 scp 到 deploy 用户的 enlab/release.next；在该用户下进入 ~/enlab，执行 `bash -n release.next`、`diff -u release.sh release.next` 检查差异（有差异返回 1 属正常），确认无人发布后 `cp -p release.sh release.bak`，再 `mv release.next release.sh`。先在预发布验证发布和回退，失败用 `cp -p release.bak release.sh` 恢复。切换网页不会自动升级服务器脚本。

## 12｜值班、备份与灾难恢复

| 周期 | 操作与判断 | 为什么 |
|---|---|---|
| 每 5 分钟 | 独立外部监控请求 HTTPS，期望 401，连续两次不符告警；另配有凭证的受控版本探测，期望 200 和批准 SHA | 单测 401 发现不了站点文件丢失。监控凭证仅存受控密钥库 |
| 每日 | 检查主机、证书剩余时间和容量；示例预警：证书不足 14 天、磁盘超过 80% | 给续期和清理留出时间 |
| 每次发布 | 异机保存已验收 ZIP、SHA256SUMS、Run ID、配置版本、发布记录和上一个好版本 | 仓库或 Actions 产物过期后仍能恢复 |
| 配置变更后 | 通过云控制台做加密磁盘快照，确认包含 Docker 数据卷所在磁盘；把 /opt/enlab 和恢复说明加密异机保管 | 只保留同机 /root 备份防不了主机丢失；证书卷含私钥 |
| 每月 | 新建隔离机做恢复演练，记录实测恢复耗时；审查 SSH 公钥、补丁、Actions 依赖和日志空间 | 能读备份不代表服务能恢复 |

**B · root 排查命令**：

```bash
cd /opt/enlab
df -h /
du -sh /home/deploy/enlab/site/releases
docker system df
docker compose ps
docker compose logs --since=30m caddy
docker inspect "$(docker compose ps -q caddy)" --format '{{range .Mounts}}{{println .Source .Destination}}{{end}}'
```

最后一条用于核对 /srv、/data 和 /config 实际位置。按保留策略归档旧版本，先看 current 和 previous，不能删除其目标。不要用全局 prune 或删除证书卷释放空间。

**主机丢失的恢复顺序**：① 隔离旧机，若有入侵迹象先换密钥；② 用可信镜像按 03 重建，或从已验证的加密快照恢复；③ 从异机档案核对摘要，按 04.2 恢复最后一个好版本；④ 恢复受控配置和相同镜像摘要，确认挂载，使用新域名演练时换独立密码和证书；⑤ 真正切换时核对 DNS 指向和证书签发，按 05–06 验收；⑥ 记录不可用时长，确认外部监控恢复。浏览器资料另行保留原文件和自建课程文本，不应承诺能从主机备份找回。

## 附录｜一页发布核对单

- [ ] 核对目标主机、域名、窗口和当班人；没有其他发布。
- [ ] main 的 push 构建成功；PR、SHA、Run ID、ZIP 摘要一致。
- [ ] 已验证旧版恢复位置；当前 SHA 与变更单一致。
- [ ] 预发布用相同 ZIP 通过认证、页面和业务验收；已获批准。
- [ ] 生产发布后 current、previous、公网版本均符合预期。
- [ ] 308、401、登录后 200、首页内容、课程和资料检查完成。
- [ ] 观察期结束；备份、记录、故障与跟进事项交接完毕。

**官方参考**：[GitHub Actions 安全实践](https://docs.github.com/en/actions/reference/security/secure-use) · [下载指定运行的构建产物](https://cli.github.com/manual/gh_run_download) · [Docker 端口与防火墙](https://docs.docker.com/engine/network/packet-filtering-firewalls/) · [Compose 环境变量](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/)。

