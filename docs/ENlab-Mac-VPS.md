# ENlab｜从 Mac 到云 VPS 的逐步部署手册

## 01 打开 Mac，先找到正确的项目

> 首次上线做 01–10，之后改网页做 11，故障看 12，想练 CI/CD 再做 13。只需要你的 Mac 和一台全新的 Ubuntu 24.04 LTS 云 VPS。Mac 开发、测试和发包，VPS 全天运行 Docker 和 Caddy。Mac 关机后网站仍可访问。GitHub 不是首次部署的前提。

> 约定：A 是 Mac 本地终端；B 是从 Mac 登录 VPS 的另一个终端；C 是网页控制台。只复制命令框里的内容。每次执行一条，核对结果再继续。没有输出常表示成功，但出现 error、failed 或红色报错就先停下。示例 IP、域名、姓名必须替换。本文默认 VPS 登录用户 ubuntu，SSH 端口 22，管理端使用默认密钥 id_ed25519。

### 1.01　打开终端 ｜ 手动操作

按 Command + 空格，输入“终端”，回车。按 Command + N 再开一个窗口。把左边叫 A，右边叫 B。

**为什么：** 把本地和服务器分开，避免在错误机器上操作。

**核对：** 此时两个窗口都在 Mac；第 04 节以后 B 才是服务器。

### 1.02　进入源码目录 ｜ A · Mac 本机

```bash
cd "/Users/Ryan/Documents/ChatGPT/English/english-lab"
```

**为什么：** cd 是切换目录。这里才是开发源码，不是 deliverables 里的历史预览副本。

**核对：** 没有报错。若使用配套 ZIP，解压后输入 cd 加空格，把 english-lab 文件夹拖入终端再回车。

### 1.03　确认路径 ｜ A · Mac 本机

```bash
pwd
```

**为什么：** 打印当前目录，防止把整台电脑或上层目录交给 Git。

**核对：** 最后一段为 english-lab。

### 1.04　确认项目齐全 ｜ A · Mac 本机

```bash
ls index.html scripts/package.py ops/release.sh ops/promote.sh ops/production/compose.yaml
```

**为什么：** 依次是网站入口、打包程序、服务器切版脚本、Mac 发布脚本和本手册专用配置。

**核对：** 列出 5 个文件。缺文件时先换到新版配套包，不要用旧手册的配置混搭。

### 1.05　检查版本管理工具 ｜ A · Mac 本机

```bash
git --version
```

**为什么：** Git 负责把每次修改保存成可追溯的版本。

**核对：** 显示 git version。若弹出开发者工具安装提示，安装完成再试。

### 1.06　检查测试工具 ｜ A · Mac 本机

```bash
node -v
```

**为什么：** 项目的自动检查由 Node 执行，不需要在云主机上安装 Node。

**核对：** 出现 v 开头的版本号；找不到时从 nodejs.org 安装 LTS，重开终端后重新进入源码目录。

### 1.07　检查打包工具 ｜ A · Mac 本机

```bash
python3 --version
```

**为什么：** 源码里的打包程序由 Python 3 运行。

**核对：** 显示 Python 3.9 或更新版；没有就从 python.org 安装。

### 1.08　在本机预览 ｜ A · Mac 本机

```bash
python3 -m http.server 8010 --bind 127.0.0.1
```

**为什么：** 启动仅本机可用的临时网站。8010 是本机端口，127.0.0.1 就是 Mac 自己。

**核对：** 终端保持运行。若端口被占用，把命令和下一步的 8010 一起改成 8011。

### 1.09　确认改的是正确网站 ｜ 手动操作

在 Mac 浏览器打开 http://127.0.0.1:8010/#/home，试一下资料、主题和练习。回 A 按 Control + C。

**为什么：** 先排除源码本身有问题。停止预览后才能在 A 继续输入命令。

**核对：** 页面能打开，A 重新出现命令提示符。空资料库不代表错误：资料按浏览器和来源保存。

## 02 用 Git 保存第一份可以恢复的代码

> 本节只做一次。项目是静态网页，服务器不会自动收到你在 Mac 浏览器里上传的课程或资料。请先另存原文件和课程内容。全站共用 enlab 账号，登录者都能打开管理页面；此方案适合私人学习，不提供多人权限隔离。

### 2.01　判断是否已有仓库 ｜ A · Mac 本机

```bash
git rev-parse --show-toplevel
```

**为什么：** 先确认这个目录是否被其他 Git 仓库管理。

**核对：** 第一次出现 not a git repository 是预期结果，继续初始化。若返回本项目目录，跳过初始化；若返回上层目录，先换到独立解压目录。

### 2.02　初始化主分支 ｜ A · Mac 本机

```bash
git init -b main
```

**为什么：** 在当前目录建立本地仓库，main 用于保存可发布版本。

**核对：** 显示 Initialized empty Git repository。此时没上传任何代码。

### 2.03　登记作者 ｜ A · Mac 本机

```bash
git config user.name "替换成你的名字"
```

**为什么：** 只设置这个项目的提交署名，不会修改其他项目。

**核对：** 无报错。

### 2.04　登记邮箱 ｜ A · Mac 本机

```bash
git config user.email "替换成你的提交邮箱"
```

**为什么：** Git 需要邮箱记录作者，可以用 GitHub 提供的隐私邮箱。

**核对：** 无报错。

### 2.05　排除本机杂项 ｜ A · Mac 本机

```bash
printf '%s\n' '.DS_Store' '.env' '.env.*' '*.pem' '*.key' '*.zip' 'node_modules/' '__pycache__/' >> .gitignore
```

**为什么：** printf 逐行输出规则，两个大于号表示追加，防止常见凭证和压缩包被误提交。

**核对：** 只执行一次。此规则不能保护已被跟踪的文件，打包程序也不会读取它。

### 2.06　挑选准备保存的文件 ｜ A · Mac 本机

```bash
git add .
```

**为什么：** 把当前项目中未被忽略的改动放入暂存区，尚未提交。

**核对：** 无报错。以后改代码只添加实际改动的文件。

### 2.07　逐个检查文件名 ｜ A · Mac 本机

```bash
git diff --cached --stat
```

**为什么：** 显示即将提交的清单。根目录的 JSON、TXT 等可能被发布给所有登录者。

**核对：** 不得含私钥、密码、个人文档或原始学习资料。发现异常先移出源码并重新检查。

### 2.08　保存基线 ｜ A · Mac 本机

```bash
git commit -m "chore: ENlab 首次上线基线"
```

**为什么：** 把通过检查的文件固定为一次提交，后面用完整编号识别它。

**核对：** 出现 main 和提交短编号。若已有干净仓库且没有修改，跳过本步。

### 2.09　核对分支 ｜ A · Mac 本机

```bash
git branch --show-current
```

**为什么：** 后面只发布 main，避免误发未完成的功能分支。

**核对：** 必须为 main。

### 2.10　核对工作区 ｜ A · Mac 本机

```bash
git status --porcelain
```

**为什么：** 检查是否仍有未保存进 Git 的修改。

**核对：** 空白才继续。有输出先看清差异，不能盲目丢弃。

## 03 准备 SSH 钥匙、云主机和域名

### 3.01　检查已有钥匙 ｜ A · Mac 本机

```bash
ls -l ~/.ssh/id_ed25519 ~/.ssh/id_ed25519.pub
```

**为什么：** 前者是留在 Mac 的私钥，后者是允许放到云平台的公钥。

**核对：** 两者都存在就跳过生成。若只有私钥，不要覆盖，先让管理员协助恢复公钥。

### 3.02　仅在两者都没有时生成 ｜ A · Mac 本机

```bash
ssh-keygen -t ed25519 -C "enlab-mac"
```

**为什么：** 创建 Ed25519 密钥对。-C 是方便辨认的标签。

**核对：** 路径提示按回车，接着输入两次密钥口令。若询问覆盖，输入 n 停止。

### 3.03　将密钥载入本机会话 ｜ A · Mac 本机

```bash
ssh-add ~/.ssh/id_ed25519
```

**为什么：** 后面的自动上传不弹密码框，所以先让 Mac 的 SSH 代理解锁密钥。

**核对：** 看到 Identity added。此处输入的是私钥口令，不是网站密码。

### 3.04　复制公钥 ｜ A · Mac 本机

```bash
pbcopy < ~/.ssh/id_ed25519.pub
```

**为什么：** 小于号把公钥内容交给 Mac 剪贴板。只能复制 .pub 结尾的文件。

**核对：** 无输出，去云控制台粘贴。

### 3.05　创建云 VPS ｜ 手动操作

云厂商控制台 → 云服务器 → 创建实例。选择 Ubuntu 24.04 LTS、公网 IPv4、SSH 密钥登录，导入刚才的公钥并绑定实例。

**为什么：** 这台独立机器负责网站常驻运行。已有空白主机可跳过创建，先确认系统和账号。

**核对：** 记录公网 IPv4、登录名、端口。若厂商提供 root，把所有 ubuntu@ 换成 root@，B 已是 root 时跳过 sudo -i。已有业务或非标准端口请先调整方案。

### 3.06　设置云防火墙 ｜ 手动操作

实例 → 安全组 → 入站规则。允许 TCP 22 来源为你当前家庭或办公公网 IPv4/32；TCP 80、443 来源为 0.0.0.0/0。

**为什么：** 22 供 Mac 管理，80 供 HTTP 跳转和证书验证，443 供 HTTPS。不要开放 Docker 管理端口。

**核对：** 确认规则绑定了这台 VPS。Mac 公网地址变化时更新 22 白名单，不能填 Mac 的局域网地址。

### 3.07　设置域名 ｜ 手动操作

在域名实际使用的 DNS 服务商添加 A 记录：例如主机记录 learn，值填 VPS 公网 IPv4，TTL 用默认值。首次用仅 DNS 模式。

**为什么：** 把 learn.example.com 指向服务器。没有可用 IPv6 时不要留下指错地址的 AAAA。

**核对：** 新子域名只有预期记录。若已承载旧站，停止本流程，先记录旧解析与迁移计划。

### 3.08　记住服务器地址 ｜ A · Mac 本机

```bash
VPS=203.0.113.10
```

**为什么：** 把例子替换成真实公网 IP，等号两边无空格。之后 $VPS 代表这个值。

**核对：** 此变量只对 A 当前窗口有效。重开窗口必须重设。

### 3.09　记住域名 ｜ A · Mac 本机

```bash
DOMAIN=learn.example.com
```

**为什么：** 替换为实际完整域名，不带 https://、斜杠或端口。

**核对：** 同样只对 A 有效。

### 3.10　核对解析 ｜ A · Mac 本机

```bash
dig +short A "$DOMAIN"
```

**为什么：** 从 Mac 查询域名对应的 IPv4。

**核对：** 应等于 VPS 地址；若为空或不同，检查 DNS 服务商和记录，等待缓存更新。

### 3.11　排查 IPv6 干扰 ｜ A · Mac 本机

```bash
dig +short AAAA "$DOMAIN"
```

**为什么：** 部分浏览器优先访问 IPv6，错误记录可能造成间歇性失败。

**核对：** 纯 IPv4 部署应为空。

## 04 从 Mac 登录云 VPS，确认不是在本机执行

### 4.01　取得服务器身份证明 ｜ 手动操作

从云控制台打开实例的网页终端，执行下方单独列出的命令。

**为什么：** 要从独立渠道确认服务器身份，不能第一次 SSH 就盲目输入 yes。

**核对：** 确保网页终端是目标实例。

### 4.02　读取主机指纹 ｜ 云控制台终端

```bash
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
```

**为什么：** -l 显示指纹，-f 指定服务器的主机公钥；它与 Mac 的用户密钥不同。

**核对：** 记下 SHA256: 开头整串值。

### 4.03　从第二个 Mac 窗口登录 ｜ B · Mac → VPS

```bash
ssh -o HostKeyAlgorithms=ssh-ed25519 ubuntu@203.0.113.10
```

**为什么：** 把 IP 换成真实地址。B 没有 A 的变量，所以这里直接写 IP。指定算法才能和上一条一致。

**核对：** 逐字符核对指纹，相符才输入 yes。超时检查安全组；Permission denied 检查用户名和公钥。

### 4.04　确认机器身份 ｜ B · 云 VPS

```bash
hostname
```

**为什么：** 显示当前主机名。以后重启或修改网关前都先核对。

**核对：** 应为云服务器名称，不应是你的 Mac。

### 4.05　确认系统 ｜ B · 云 VPS

```bash
cat /etc/os-release
```

**为什么：** 读取系统版本，防止把 Ubuntu 专用安装命令用于其他发行版。

**核对：** 确认 Ubuntu、24.04、noble，其他版本不要沿用软件源。

### 4.06　确认权限 ｜ B · 云 VPS

```bash
sudo -v
```

**为什么：** 检查当前账号是否能以管理员权限管理系统。

**核对：** 不报权限错误。若提示输入密码，使用该服务器账户的 sudo 密码。

### 4.07　查看磁盘 ｜ B · 云 VPS

```bash
df -h /
```

**为什么：** -h 用易读单位显示系统盘空间。Docker 镜像和多个发布版本都需要磁盘。

**核对：** 查看 Avail，空间紧张先扩容。

### 4.08　检查网站端口 ｜ B · 云 VPS

```bash
sudo ss -ltnp '( sport = :80 or sport = :443 )'
```

**为什么：** 列出正在监听 HTTP 和 HTTPS 的进程及端口。

**核对：** 只有表头才继续。有 nginx、宝塔或其他服务时不要强停，也不要抢占端口。

## 05 在云 VPS 安装 Docker，不在 Mac 安装

> B 从现在起是云端。仅适用于新装 Ubuntu 24.04；已有 Docker 的机器先执行本节末尾的版本检查，能正常使用就跳过安装。Docker 负责运行网关，Compose 用一个文件描述如何启动网关。

### 5.01　刷新软件目录 ｜ B · 云 VPS

```bash
sudo apt update
```

**为什么：** 让 Ubuntu 获取可用软件列表；它没有安装升级。

**核对：** 没有签名、网络或软件源错误。

### 5.02　应用系统更新 ｜ B · 云 VPS

```bash
sudo apt upgrade
```

**为什么：** 修补新机器镜像中的已知问题；确认待更新清单再按 Y。

**核对：** 若系统提示需要重启，在云控制台重启新机，然后按 04 重新连接 B。

### 5.03　装基础工具 ｜ B · 云 VPS

```bash
sudo apt install -y ca-certificates curl python3 unzip util-linux
```

**为什么：** 依次提供 HTTPS 信任根、下载、解压与发布逻辑、ZIP 工具、flock 文件锁。-y 自动确认这些包。

**核对：** 安装顺利结束。

### 5.04　创建签名目录 ｜ B · 云 VPS

```bash
sudo install -m 0755 -d /etc/apt/keyrings
```

**为什么：** -d 创建目录；0755 让管理员可写、软件安装工具可读取。

**核对：** 无报错。

### 5.05　取得 Docker 签名公钥 ｜ B · 云 VPS

```bash
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
```

**为什么：** -f 遇 HTTP 错误退出，-sS 仅显示错误，-L 跟随重定向，-o 指定文件。APT 将用它验证软件仓库。

**核对：** 无报错。网络失败不要继续写源或禁用证书校验。

### 5.06　让 APT 能读公钥 ｜ B · 云 VPS

```bash
sudo chmod a+r /etc/apt/keyrings/docker.asc
```

**为什么：** a+r 给所有用户读取权限。这里只处理公开的仓库签名公钥。

**核对：** 无报错。

### 5.07　登记官方仓库 ｜ B · 云 VPS

```bash
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu noble stable" | sudo tee /etc/apt/sources.list.d/docker.list
```

**为什么：** 括号内查询 CPU 架构，signed-by 指定签名，noble 对应 24.04，tee 以管理员身份写入仓库文件。

**核对：** 回显一行，包含 amd64 或 arm64、noble stable。仅用于此前未配置 Docker 源的新机。

### 5.08　加载新仓库 ｜ B · 云 VPS

```bash
sudo apt update
```

**为什么：** 刚添加的源要重新读取，才能找到 Docker 官方包。

**核对：** 看到 download.docker.com，无 GPG 错误。

### 5.09　安装容器引擎 ｜ B · 云 VPS

```bash
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
```

**为什么：** 分别装引擎、命令行、容器运行时、镜像构建工具和 Compose 插件。

**核对：** 安装完成。若提示包冲突先查原有软件，不直接卸载其他业务依赖。

### 5.10　启动 Docker ｜ B · 云 VPS

```bash
sudo systemctl enable --now docker
```

**为什么：** enable 设为开机启动，--now 表示现在也启动。

**核对：** 无报错。

### 5.11　验证引擎 ｜ B · 云 VPS

```bash
sudo docker version
```

**为什么：** 同时检查命令行和后台服务，不能只看客户端版本。

**核对：** 同时出现 Client 和 Server。

### 5.12　验证 Compose ｜ B · 云 VPS

```bash
sudo docker compose version
```

**为什么：** 后续通过 compose.yaml 管理网关。

**核对：** 出现版本号。

### 5.13　验证能拉取并运行镜像 ｜ B · 云 VPS

```bash
sudo docker run --rm hello-world
```

**为什么：** 下载官方测试镜像并执行，--rm 在它退出后清理测试容器。

**核对：** 看到 Hello from Docker!，否则先解决 Docker 网络或权限。

## 06 创建只负责发网页的 deploy 用户

> ubuntu 管理系统；deploy 只能发布网页，不授予 Docker 和 sudo；enlab 是浏览器登录名。这三个名字从不同入口使用。以下操作只做一次。

### 6.01　创建发布账号 ｜ B · 云 VPS

```bash
sudo adduser --disabled-password --gecos "" deploy
```

**为什么：** 创建带家目录的普通用户，禁用密码登录，之后使用 SSH 公钥。

**核对：** 已有同名用户时先检查归属，不要覆盖它的登录文件。

### 6.02　建立密钥目录 ｜ B · 云 VPS

```bash
sudo install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
```

**为什么：** 700 只允许本人进入，-o 和 -g 指定所属用户和组。

**核对：** 无报错。

### 6.03　建立版本目录 ｜ B · 云 VPS

```bash
sudo install -d -m 755 -o deploy -g deploy /home/deploy/enlab /home/deploy/enlab/site
```

**为什么：** 同时明确指定父目录和网站目录归 deploy，保证脚本能写入。deploy 可以更新它，Caddy 将以只读方式挂载。

**核对：** 无报错。

### 6.04　隔离网关配置 ｜ B · 云 VPS

```bash
sudo install -d -m 700 /opt/enlab
```

**为什么：** 只有管理员能进入，站点认证哈希和容器配置不放到网页里。

**核对：** 无报错。

### 6.05　从 Mac 发送公钥 ｜ A · Mac 本机

```bash
scp ~/.ssh/id_ed25519.pub "ubuntu@$VPS:enlab.pub"
```

**为什么：** scp 通过 SSH 复制文件。冒号左边是远端账号和 IP，右边是远端家目录内文件名。

**核对：** 传输完成，显示 100%。

### 6.06　授权新账号 ｜ B · 云 VPS

```bash
sudo install -m 600 -o deploy -g deploy ~/enlab.pub /home/deploy/.ssh/authorized_keys
```

**为什么：** 把公钥登记到新建账号，600 只准账号本人读写。此命令会覆盖同名文件，只用于新账号。

**核对：** 无报错，保留 B 会话避免失去管理入口。

### 6.07　模拟自动发布登录 ｜ A · Mac 本机

```bash
ssh -o BatchMode=yes "deploy@$VPS" whoami
```

**为什么：** 不允许交互输入密码，提前验证脚本能登录。远端执行 whoami 后自动回 Mac。

**核对：** 仅输出 deploy。失败检查 ssh-add、密钥和文件权限。

### 6.08　发送切版程序 ｜ A · Mac 本机

```bash
scp ops/release.sh "deploy@$VPS:enlab/release.sh"
```

**为什么：** 只把负责解压和换版本的脚本放在服务器，之后不用每次重传。

**核对：** 100%。

### 6.09　检查远端脚本语法 ｜ A · Mac 本机

```bash
ssh "deploy@$VPS" 'bash -n ~/enlab/release.sh'
```

**为什么：** -n 只检查 Bash 语法，不执行发布。单引号保证波浪号由远端解释。

**核对：** 无报错。

### 6.10　发送专用网关配置 ｜ A · Mac 本机

```bash
scp ops/production/compose.yaml ops/production/Caddyfile "ubuntu@$VPS:~/"
```

**为什么：** 发送两份已经调整路径的模板，避免手工改错。不要混用旧 Docker 包的模板。

**核对：** 两个文件均 100%。

### 6.11　安装网关配置 ｜ B · 云 VPS

```bash
sudo install -m 600 ~/compose.yaml ~/Caddyfile /opt/enlab/
```

**为什么：** 复制到管理员专属目录。日常网页更新不执行本行，避免覆盖生产配置。

**核对：** 无报错。

## 07 回 Mac 做测试、打包、固定版本

> 以后每次手动发布都做本节。先在 A 确认仍在源码目录。首次在 Mac 本地构建，想改成 GitHub 自动构建时看 13。

### 7.01　检查是否有遗漏 ｜ A · Mac 本机

```bash
git status --porcelain
```

**为什么：** 防止把尚未提交的改动混进已标好版本号的发布包。

**核对：** 必须空白。打包脚本还会读取被忽略的根目录静态文件，后面要再核对清单。

### 7.02　运行自动测试 ｜ A · Mac 本机

```bash
( set -e; for t in tests/*.cjs; do node "$t"; done )
```

**为什么：** 括号里另开临时执行环境；set -e 遇错退出；for 枚举每个测试文件，node 逐个执行，done 结束循环。

**核对：** 全部通过才能继续。失败先在 Mac 修复并重新提交。

### 7.03　记录完整提交号 ｜ A · Mac 本机

```bash
SHA=$(git rev-parse HEAD)
```

**为什么：** 括号中的命令读取当前提交编号，存到变量 SHA。服务器将用它区分版本。

**核对：** 赋值本身没有输出。

### 7.04　读出版本 ｜ A · Mac 本机

```bash
echo "$SHA"
```

**为什么：** 核对本次候选版本，写入发布记录。

**核对：** 40 位十六进制字符。不要用 Git 显示的 7 位短编号。

### 7.05　运行项目打包程序 ｜ A · Mac 本机

```bash
python3 scripts/package.py
```

**为什么：** 把网页运行需要的文件打成静态包。完整源码包和 Docker 包不是日常上传目标。

**核对：** 显示 deliverables 下的文件路径。

### 7.06　设置归档位置 ｜ A · Mac 本机

```bash
DIR="$HOME/enlab-releases/$SHA"
```

**为什么：** 让每个版本拥有自己的 Mac 归档目录，避免被下一次打包覆盖。

**核对：** 无输出。

### 7.07　创建归档目录 ｜ A · Mac 本机

```bash
mkdir -p "$DIR"
```

**为什么：** -p 允许同时创建上级目录。

**核对：** 无报错。

### 7.08　设置版本包名称 ｜ A · Mac 本机

```bash
ZIP="$DIR/$SHA.zip"
```

**为什么：** 发布助手要求文件名为完整 SHA 加 .zip。

**核对：** 无输出。

### 7.09　保留首次成品 ｜ A · Mac 本机

```bash
cp -n ../deliverables/Type-Learn-static-site.zip "$ZIP"
```

**为什么：** -n 不覆盖已有同版本包。若同一提交曾打过包，直接复用原成品。

**核对：** 目标文件存在。若想发布新内容必须先做新提交。

### 7.10　检查压缩包完整性 ｜ A · Mac 本机

```bash
unzip -tq "$ZIP"
```

**为什么：** -t 测试能否解压，-q 减少普通输出。

**核对：** No errors detected 或无错误。

### 7.11　查看包内所有文件 ｜ A · Mac 本机

```bash
unzip -Z1 "$ZIP"
```

**为什么：** 只列文件名。防止误传个人资料或整体源码。

**核对：** 根层有 index.html、app.js、home.css，无 .env、密钥、个人文件和多余目录。

### 7.12　计算文件摘要 ｜ A · Mac 本机

```bash
DIGEST=$(shasum -a 256 "$ZIP" | awk '{print $1}')
```

**为什么：** shasum 算出 ZIP 的 SHA256，管道交给 awk，只取第一列。Git SHA 表示代码版本，DIGEST 验证传输的具体文件。

**核对：** 无输出。

### 7.13　保存校验依据 ｜ A · Mac 本机

```bash
printf '%s  %s\n' "$DIGEST" "$SHA.zip" > "$DIR/SHA256SUMS"
```

**为什么：** 把摘要和文件名写入旁边的清单。以后恢复时先对照原记录，不能重新算一个值冒充原值。

**核对：** Mac 归档目录中有 ZIP 和 SHA256SUMS。

### 7.14　核对即将发布的对象 ｜ A · Mac 本机

```bash
printf '目标 %s / 域名 %s / 版本 %s / 摘要 %s\n' "$VPS" "$DOMAIN" "$SHA" "$DIGEST"
```

**为什么：** 最后一次确认不会发错服务器或拿错文件。

**核对：** 四项都有值；IP、域名正确，版本 40 位，摘要 64 位。将这一行存入发布记录。

## 08 首次把网页放到 VPS

> 本节仅首次执行。已上线的版本必须按 11 更新，不能再传 empty。此时还没有启动网站，浏览器暂时无法访问是正常的。

### 8.01　首次发布文件 ｜ A · Mac 本机

```bash
bash ops/promote.sh "$VPS" "$ZIP" "$DIGEST" empty
```

**为什么：** 四个参数分别为目标 IP、Mac 包路径、预期摘要和预期线上状态。empty 表示这应当是一台还没发布过的机器。

**核对：** 看到校验 OK 和当前版本 releases/完整SHA。若提示线上已变化，先调查，不能强制覆盖。

### 8.02　检查服务器目录 ｜ A · Mac 本机

```bash
ssh "deploy@$VPS" 'ls -l ~/enlab/site'
```

**为什么：** 远端列出链接和版本目录。current 是入口，releases 存所有版本。

**核对：** current 指向 releases/本次SHA；第一次没有 previous 正常。

### 8.03　读取实际版本 ｜ A · Mac 本机

```bash
ssh "deploy@$VPS" 'cat ~/enlab/site/current/version.txt'
```

**为什么：** 核实服务器已收到正确版本。

**核对：** 与第 07 节 echo 输出完全一致。

> 脚本内部按顺序做了什么？① 本机检查 SHA 格式、ZIP 和摘要。② SSH 创建随机临时文件，避免传输一半就被使用。③ scp 上传。④ 在 VPS 上锁，防止两次发布同时切换。⑤ 比对预期旧版本和服务器 current，不一致就退出。⑥ 再算一次摘要。⑦ release.sh 解压到临时目录并检查页面依赖。⑧ 保存旧指针 previous，把 current 一次切到新目录。若 SSH 中断，先读实际版本再决定，不能盲目重发。

## 09 在 VPS 启动网站和 HTTPS

### 9.01　进入管理员会话 ｜ B · 云 VPS

```bash
sudo -i
```

**为什么：** 切换到 root，用于管理 Docker 和只有管理员能读的配置。

**核对：** 提示符通常变成 #。后续标有 B 的命令都在这台 VPS。

### 9.02　进入网关目录 ｜ B · 云 VPS

```bash
cd /opt/enlab
```

**为什么：** Compose 默认在当前目录找 compose.yaml 和 .env。

**核对：** 没有目录错误。

### 9.03　确认只读挂载 ｜ B · 云 VPS

```bash
grep /srv compose.yaml Caddyfile
```

**为什么：** 检查服务器目录与容器目录对应关系。

**核对：** 必须有 /home/deploy/enlab/site:/srv:ro 和 root * /srv/current。ro 表示容器不可写，挂载父目录才能看到以后发生的切换。

### 9.04　读取镜像引用 ｜ B · 云 VPS

```bash
IMAGE=$(awk '/^    image:/{print $2}' compose.yaml)
```

**为什么：** 从模板的 image 行取第二列，避免密码生成工具和实际服务版本不一致。

**核对：** 无输出。

### 9.05　确认镜像名称 ｜ B · 云 VPS

```bash
echo "$IMAGE"
```

**为什么：** 防止变量取错。

**核对：** 应为 caddy 开头的固定标签；没有内容先查配置文件。

### 9.06　下载镜像 ｜ B · 云 VPS

```bash
docker pull "$IMAGE"
```

**为什么：** 首次从镜像仓库下载网关程序，只下载、不启动。

**核对：** 显示下载完成或镜像已存在。若标签不可用，先到 hub.docker.com/_/caddy 确认可用官方 2.x 标签，修改配置后重新读取 IMAGE，不盲目换 latest。

### 9.07　查看镜像摘要 ｜ B · 云 VPS

```bash
docker image inspect "$IMAGE" --format '{{index .RepoDigests 0}}'
```

**为什么：** 记录这次实际下载的镜像内容标识；相同标签未来可能指向不同内容。

**核对：** 将 caddy@sha256:… 记入运维记录。

### 9.08　锁定镜像 ｜ B · 云 VPS

```bash
nano compose.yaml
```

**为什么：** 把 image: 后的标签替换为上一条完整的 caddy@sha256:…，保留原缩进。避免后续重建意外升级。

**核对：** Control + O 保存，Enter 确认，Control + X 退出。不要按 Command。

### 9.09　生成网站密码哈希 ｜ B · 云 VPS

```bash
docker run --rm -it "$IMAGE" caddy hash-password
```

**为什么：** 临时容器交互读取两遍新网站密码，输出哈希后自动清理。输入时不显示字符是正常的。

**核对：** 密码存密码管理器，复制完整哈希供下一步使用。此密码与云服务器密码不同。

### 9.10　限制新文件权限 ｜ B · 云 VPS

```bash
umask 077
```

**为什么：** 让本次管理员会话新建的文件默认仅本人可读写。

**核对：** 无输出。

### 9.11　创建站点配置 ｜ B · 云 VPS

```bash
nano .env
```

**为什么：** 在当前目录建立环境配置；下面两行是文件内容，不是在终端执行。

**核对：** 按下一小节填写完再保存。

### 9.12　文件第 1 行 ｜ .env 文件内容

```dotenv
ENLAB_DOMAIN=learn.example.com
```

**为什么：** 改为你的真实域名，不要加协议或路径。Caddy 用它决定证书和站点。

**核对：** 与 A 的 DOMAIN 一致。不能在这里直接填 $DOMAIN，因为 B 与 A 不是同一会话。

### 9.13　文件第 2 行 ｜ .env 文件内容

```dotenv
ENLAB_HASH='替换成完整密码哈希'
```

**为什么：** 保留英文单引号，避免 Compose 把哈希里的美元符号当作变量。

**核对：** 两行写好，Control + O、Enter、Control + X。不要把 .env 上传至 Git。

### 9.14　收紧权限 ｜ B · 云 VPS

```bash
chmod 600 .env
```

**为什么：** 防止其他普通系统用户读写哈希。

**核对：** 无输出。

### 9.15　第一道检查 ｜ B · 云 VPS

```bash
docker compose config -q
```

**为什么：** 只检查 Compose 语法、必要变量是否填写，不打印展开后的配置。

**核对：** 没有错误才继续。

### 9.16　第二道检查 ｜ B · 云 VPS

```bash
docker compose run --rm --no-deps caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
```

**为什么：** 使用临时容器检查网关配置。第一个 caddy 是服务名，第二个是程序名，validate 只校验。

**核对：** 看到 Valid configuration。它不代表公网证书已经签发。

### 9.17　启动生产服务 ｜ B · 云 VPS

```bash
docker compose up -d
```

**为什么：** 创建容器和证书卷，-d 让容器在后台运行。Caddy 自动申请域名证书。

**核对：** 出现 Started 或 Running。

### 9.18　检查是否反复退出 ｜ B · 云 VPS

```bash
docker compose ps
```

**为什么：** 查看服务状态和宿主机端口映射。

**核对：** 显示 Up，80 与 443 已映射。Restarting 或 Exited 先看日志。

### 9.19　读取最近日志 ｜ B · 云 VPS

```bash
docker compose logs --tail=60 caddy
```

**为什么：** 只读最后 60 行，判断证书申请、端口或配置是否失败。

**核对：** 没有持续错误。签发失败先核实 DNS、安全组和端口，不要反复删卷重建。

### 9.20　从容器内部读版本 ｜ B · 云 VPS

```bash
docker compose exec -T caddy cat /srv/current/version.txt
```

**为什么：** 确认正在服务的容器能读取正确挂载；-T 不分配交互终端。

**核对：** 输出与 A 的 SHA 一致。若找不到文件回查 08 和挂载。

## 10 从 Mac 验收公网网站

> 每次发布都执行。curl 提示密码时输入第 09 节的网站密码；不加 -k 跳过证书检查。首次签发可能需要等待。以下检查按顺序执行，有一项不符就先排查。

### 10.01　验证强制加密 ｜ A · Mac 本机

```bash
curl -sSI --max-time 15 "http://$DOMAIN/"
```

**为什么：** -I 只读响应头，-sS 隐藏进度保留错误，最多等 15 秒。

**核对：** 308，Location 指向相同域名的 https 地址。

### 10.02　验证陌生人不能直入 ｜ A · Mac 本机

```bash
curl -sSI --max-time 15 "https://$DOMAIN/"
```

**为什么：** 访问时不带账号，同时检查 TLS 证书。

**核对：** 401 和 WWW-Authenticate 才符合预期。若是 200，立即按 12 停止专用网关，检查认证。

### 10.03　验证登录和线上版本 ｜ A · Mac 本机

```bash
curl -fsS -u enlab "https://$DOMAIN/version.txt"
```

**为什么：** -u 指定登录名，密码由提示符读取；-f 遇 HTTP 错误失败。

**核对：** 输出与本次目标 SHA 一致。若是 401，检查密码和 .env 中哈希。

### 10.04　下载真实入口页 ｜ A · Mac 本机

```bash
curl -fsS -u enlab "https://$DOMAIN/" -o "$DIR/online.html"
```

**为什么：** -o 保存服务器实际返回的 HTML，以排除错误站点。

**核对：** 无错误，归档目录多一个 online.html。

### 10.05　比较网站文件 ｜ A · Mac 本机

```bash
unzip -p "$ZIP" index.html | cmp - "$DIR/online.html"
```

**为什么：** 从 ZIP 中读取原始 index.html，管道交给 cmp 按字节比较，减号代表标准输入。

**核对：** 无输出表示一致，出现 differ 表示不是同一个页面。回滚后应先换回旧包路径。

### 10.06　做真实业务验收 ｜ 手动操作

在 Mac 无痕窗口打开 https://你的域名/#/home，账号 enlab。切换主题、查看资料，用测试内容完成一次打字提交。再用手机关闭 Wi-Fi 试访问。

**为什么：** 检查 JS、样式、手机网络和外部依赖。单纯返回 200 检查不出白屏。

**核对：** 浏览器证书正常、页面和操作可用。新域名不会自动带入本机浏览器资料。不要为排障清除旧站本地数据。

### 10.07　记录发布证据 ｜ 手动操作

保存时间、域名、SHA、ZIP 摘要、镜像摘要、验证结果；把 Mac 归档目录加密备份到另一处。

**为什么：** VPS 故障时能追溯当前版本。单机无法保证零停机。

**核对：** 观察 15 分钟后再确认页面和容器状态。云平台创建一次系统盘快照，并确认包含 Docker 数据卷所在磁盘。

### 10.08　退出管理员身份 ｜ B · 云 VPS

```bash
exit
```

**为什么：** 减少误以 root 执行操作的机会。

**核对：** 回到 ubuntu 用户。如果本来就是 root 并未执行 sudo -i，此步即断开 SSH。

### 10.09　断开服务器 ｜ B · 云 VPS

```bash
exit
```

**为什么：** 结束 SSH，不会停止后台容器。

**核对：** 回到 Mac。再次从手机访问，确认网站仍在线。

## 11 以后每次更新代码，按这里操作

> 以下示例用本地 Git 管理的单人流程。已经接入 GitHub 团队审查时，不要直接合并到本地 main 发布，改走 13。只改网页不重复安装、不改证书、不重新上传 Docker 配置。

### 11.01　回到项目 ｜ A · Mac 本机

```bash
cd "/Users/Ryan/Documents/ChatGPT/English/english-lab"
```

**为什么：** 新终端默认在家目录，先进入真正的项目。

**核对：** 配套包用户改为自己的解压路径。

### 11.02　重新登记目标 ｜ A · Mac 本机

```bash
VPS=203.0.113.10
```

**为什么：** 重开终端后必须重新赋值，换真实地址。

**核对：** 无输出。

### 11.03　重新登记域名 ｜ A · Mac 本机

```bash
DOMAIN=learn.example.com
```

**为什么：** 为外网检查指定真实域名。

**核对：** 无输出。

### 11.04　记录当前生产版本 ｜ A · Mac 本机

```bash
ssh "deploy@$VPS" 'cat ~/enlab/site/current/version.txt'
```

**为什么：** 先读出生产正在使用的版本。

**核对：** 必须与上一次成功发布记录一致。若不同先查是否有人做过变更。

### 11.05　填写本次预期旧版本 ｜ A · Mac 本机

```bash
OLD=替换为已核对的40位旧SHA
```

**为什么：** 发布助手在真正切换前还会比对一次，防止你覆盖其他人刚上线的版本。

**核对：** 不要填 empty，保存这个编号用于回滚。

### 11.06　确认主分支 ｜ A · Mac 本机

```bash
git switch main
```

**为什么：** 从上一次稳定版本出发。

**核对：** 显示 main。

### 11.07　确认工作区干净 ｜ A · Mac 本机

```bash
git status --short
```

**为什么：** 检查是否夹带上次未完成的工作。

**核对：** 无输出。要是已经改了代码，先看 git diff，别重置或丢弃。

### 11.08　建立练习分支 ｜ A · Mac 本机

```bash
git switch -c practice/title-v2
```

**为什么：** -c 创建并切换分支，主分支暂时不动。

**核对：** 首次使用此名；下次换新的分支名称。

### 11.09　做一个可见的小改动 ｜ A · Mac 本机

```bash
nano index.html
```

**为什么：** Control + W 搜索 <title>，只改标签内文字为 ENlab · V2。不要修改其他结构。

**核对：** Control + O、Enter、Control + X。若改 JS/CSS，也要更新入口文件里对应 ?v= 的版本号。

### 11.10　本地预览 ｜ A · Mac 本机

```bash
python3 -m http.server 8010 --bind 127.0.0.1
```

**为什么：** 先在 Mac 验证标题变化，此时公网网站仍未修改。

**核对：** 浏览器打开 http://127.0.0.1:8010/ 查看标签页，之后在 A 按 Control + C。

### 11.11　核对差异 ｜ A · Mac 本机

```bash
git diff --word-diff
```

**为什么：** 按词显示修改，避免整行 HTML 难以辨认。

**核对：** 只应修改预期内容，按 q 返回。

### 11.12　选择文件 ｜ A · Mac 本机

```bash
git add index.html
```

**为什么：** 只把这次明确改动的文件放入暂存区。

**核对：** 若还改了其他文件，同样显式添加。

### 11.13　生成新提交 ｜ A · Mac 本机

```bash
git commit -m "feat: 更新 ENlab 标签页标题"
```

**为什么：** 生成新的 SHA。此刻只是本地变化。

**核对：** 显示新编号。已接入 GitHub 的从此处转 13.2。

### 11.14　回到稳定分支 ｜ A · Mac 本机

```bash
git switch main
```

**为什么：** 准备接收已确认的修改。

**核对：** 显示 main。

### 11.15　合并本次变更 ｜ A · Mac 本机

```bash
git merge --ff-only practice/title-v2
```

**为什么：** 只允许直接向前移动；两边有冲突就拒绝，不自动改写历史。

**核对：** 显示 Fast-forward。失败先检查分支，不使用强制重置。

### 11.16　重新执行第 07 节全部命令 ｜ 手动操作

必须从测试一直做到最后打印目标。不要执行 08。

**为什么：** 生成新的 SHA、ZIP 和 DIGEST，旧版本仍在服务器上。

**核对：** 确认 SHA 是新版，OLD 是上次版本，两者不同。

### 11.17　正式发布更新 ｜ A · Mac 本机

```bash
bash ops/promote.sh "$VPS" "$ZIP" "$DIGEST" "$OLD"
```

**为什么：** 最后的 OLD 替代首次的 empty。服务器仍是已知旧版才允许切换。

**核对：** 看到当前版本为新 SHA。若失败先查真实版本，不能假定没有切换。

### 11.18　查看两个版本 ｜ A · Mac 本机

```bash
ssh "deploy@$VPS" 'ls -l ~/enlab/site'
```

**为什么：** 确认 current 是新版，previous 是刚才的旧版。

**核对：** 重新做 10 的 Mac 和浏览器验收。标题变化，旧页面刷新后生效。

## 12 出故障时先判断，再回滚

> 关闭其他发布入口，确保只有一名操作人。打开新终端时先按 11 前三条恢复目录和变量。回滚只恢复网页代码，不会撤销 Git、不恢复浏览器数据，也不能修复证书或 DNS。

### 12.01　确认要操作的服务器 ｜ A · Mac 本机

```bash
printf '%s %s\n' "$VPS" "$DOMAIN"
```

**为什么：** 防止误操作其他主机。

**核对：** IP 和域名符合故障记录。

### 12.02　检查当前版 ｜ A · Mac 本机

```bash
ssh "deploy@$VPS" 'cat ~/enlab/site/current/version.txt'
```

**为什么：** 决定刚才的发布是否真的生效。

**核对：** 若仍是正常旧版就不要执行回滚。若确实是坏版本，记下编号。

### 12.03　检查上一版 ｜ A · Mac 本机

```bash
ssh "deploy@$VPS" 'cat ~/enlab/site/previous/version.txt'
```

**为什么：** 检查准备回去的版本是否真的是已知可用版本。

**核对：** 必须与之前 OLD 一致。首次没有 previous，只能修复或撤站。

### 12.04　确认后仅执行一次 ｜ A · Mac 本机

```bash
ssh "deploy@$VPS" 'cd ~/enlab && flock -n .promotion.lock bash release.sh rollback'
```

**为什么：** 进入发布目录，取得与发布助手相同的锁，再交换 current 和 previous。重复执行会把坏版本再次上线。

**核对：** 输出预期旧 SHA。锁失败时等其他操作结束再重新检查两个指针。

### 12.05　复核公网 ｜ A · Mac 本机

```bash
curl -fsS -u enlab "https://$DOMAIN/version.txt"
```

**为什么：** 确认访问者确实收到旧版本。

**核对：** 对照旧发布记录，重新检查浏览器业务。若要比较 HTML，使用旧版本归档的 ZIP。

### 12.06　修正本地代码历史 ｜ A · Mac 本机

```bash
git log -5 --oneline
```

**为什么：** 只读最近 5 次提交，找出引入缺陷的提交号。

**核对：** 先确认是普通提交，团队项目用修复 PR。

### 12.07　仅本地单人流程撤销错误改动 ｜ A · Mac 本机

```bash
git revert --no-edit 替换成错误的普通提交号
```

**为什么：** 生成反向提交，保留历史，不强推。此命令不会直接改服务器。

**核对：** 检查代码重新测试。下一次上线重新核实实际 OLD，按 07 和 11 的正式发布步骤执行。

> 以下只用于认证失效、首次上线无可回滚版本等必须暂停访问的事故。重新从 B 登录目标 VPS，确认 hostname 后执行。不要为普通网页错误删除证书卷。

### 12.08　紧急停止专用网关 ｜ B · 云 VPS

```bash
sudo docker compose -f /opt/enlab/compose.yaml stop caddy
```

**为什么：** -f 指定正确的配置文件；stop 暂停服务但保留证书和数据。

**核对：** 公网暂时不可访问。只用于这台独占网关的 VPS。

### 12.09　查看最近错误 ｜ B · 云 VPS

```bash
sudo docker compose -f /opt/enlab/compose.yaml logs --tail=80 caddy
```

**为什么：** 区分域名签发、配置错误和挂载问题。

**核对：** 超时查安全组与 DNS；401 查密码；404 查 /srv/current；白屏先查浏览器控制台资源错误。

### 12.10　修复后恢复 ｜ B · 云 VPS

```bash
sudo docker compose -f /opt/enlab/compose.yaml up -d
```

**为什么：** 重新启动服务。若改了配置，恢复前先按 09 做两道校验。

**核对：** 重做第 10 节验证。不要用删除卷或清除所有浏览器数据来试错。

## 13 接入 GitHub：自动测试和打包，由 Mac 批准发布

> 13.1 是一次性接入；13.2 是以后的每次更新。这个阶段不需要改 VPS，也不需要把 SSH 私钥发给 GitHub。CI 是自动检查代码和生成 ZIP；CD 是把审核过的同一成品交给 Mac 脚本受控发布。没有第二台 VPS，建议先在 Mac 解压候选包试跑，不能把本地预览当成已验证公网环境。

### 13.01　13.1 创建私有仓库 ｜ 手动操作

GitHub → New repository → enlab → Private → 不勾选 README、许可证和 .gitignore → Create。

**为什么：** 远端空仓库才能直接接收本地已有的 Git 历史。

**核对：** 已有仓库跳过；若远端不是空仓库，不强制覆盖。

### 13.02　检查 GitHub CLI ｜ A · Mac 本机

```bash
gh --version
```

**为什么：** gh 用于登录、下载 CI 构建产物。

**核对：** 若找不到，去 https://cli.github.com/ 安装；已有 Homebrew 可执行下一行。

### 13.03　仅缺 gh 且已装 Homebrew 时 ｜ A · Mac 本机

```bash
brew install gh
```

**为什么：** 通过 Mac 软件包管理器安装 GitHub CLI。

**核对：** 再检查 gh 版本。

### 13.04　授权登录 ｜ A · Mac 本机

```bash
gh auth login
```

**为什么：** 选 GitHub.com、HTTPS、浏览器登录。

**核对：** 浏览器授权后显示登录成功，令牌不要写入仓库。

### 13.05　让 Git 使用这份授权 ｜ A · Mac 本机

```bash
gh auth setup-git
```

**为什么：** 配置 HTTPS 的 Git 凭据助手，避免把密码写进远端地址。

**核对：** 无报错。

### 13.06　核对远端 ｜ A · Mac 本机

```bash
git remote -v
```

**为什么：** 检查是否已经绑定其他 GitHub 仓库。

**核对：** 为空才执行下一行；已有正确 origin 就跳过。

### 13.07　关联远端 ｜ A · Mac 本机

```bash
git remote add origin https://github.com/YOURNAME/enlab.git
```

**为什么：** YOURNAME 换成真实账户名。origin 是远端简称。

**核对：** 再次运行上一条核对地址。

### 13.08　创建工作流目录 ｜ A · Mac 本机

```bash
mkdir -p .github/workflows
```

**为什么：** GitHub 从仓库根目录的这个路径加载工作流。

**核对：** 目录建立。

### 13.09　安装仅构建流程 ｜ A · Mac 本机

```bash
cp -n ops/production/ci.yml .github/workflows/enlab.yml
```

**为什么：** 模板只保留测试、打包、摘要和归档，避免旧部署流程重复发版。-n 不覆盖已有文件。

**核对：** 若已有其他工作流先审查，不能同时保留另一条自动生产发布链路。

### 13.10　检查工作流 ｜ A · Mac 本机

```bash
cat .github/workflows/enlab.yml
```

**为什么：** 核对触发事件、命令和权限。核心命令逐行说明见下一节。

**核对：** 只有 build，没有 deploy，不需要 VPS 密钥。正式团队环境应把外部 Actions 标签换成审核过的完整提交号。

### 13.11　暂存工作流 ｜ A · Mac 本机

```bash
git add .github/workflows/enlab.yml
```

**为什么：** 只有纳入 Git 的 YAML 才会上传。

**核对：** 无报错。

### 13.12　提交 CI 配置 ｜ A · Mac 本机

```bash
git commit -m "ci: 测试并保存静态站点发布包"
```

**为什么：** 将流水线配置一起留在版本历史中。

**核对：** 显示新提交。

### 13.13　首次推送 main ｜ A · Mac 本机

```bash
git push -u origin main
```

**为什么：** -u 建立本地和远程 main 追踪关系，后面可直接 pull。

**核对：** GitHub Actions 出现 ENlab；若失败检查授权和远端历史，不强推。

### 13.14　启用团队检查 ｜ 手动操作

GitHub → Settings → Rules → Rulesets，若套餐支持，为 main 要求 PR、build 成功，禁止强推。

**为什么：** 强制把测试放在合并之前，不能仅靠发布人记得。

**核对：** 确认 build 已跑过且规则真实启用。单人练习不要设置自己无法满足的审批人数。

> CI 文件怎么读？on 决定何时执行，permissions 只读，runs-on 是临时 Linux 环境；checkout 取代码。set -e 让失败立即停止；for 循环逐个运行测试；python3 生成网站包；cp 用 GitHub 提供的提交号命名；unzip -tq 检查压缩包；sha256sum 打印内层 ZIP 摘要；upload-artifact 把 ZIP 保存为 website，保留 14 天。CI 未通过时不能发生产。

### 13.15　13.2 开发分支完成后推送 ｜ A · Mac 本机

```bash
git push -u origin HEAD
```

**为什么：** 在第 11 节本地提交功能分支之后执行。HEAD 表示当前分支。

**核对：** 当前必须是开发分支，不是 main。

### 13.16　提交并合并 PR ｜ 手动操作

GitHub → Compare & pull request → 目标 main → 检查 Files changed → 等 build 成功 → 合并。

**为什么：** 审查真实差异。合并后 main 会单独构建，不能误用 PR 的测试包。

**核对：** 记录 Actions 中 main、push、成功的运行编号和完整提交号。

### 13.17　切回主分支 ｜ A · Mac 本机

```bash
git switch main
```

**为什么：** 准备同步远端合并结果。

**核对：** 显示 main。

### 13.18　同步远端 ｜ A · Mac 本机

```bash
git pull --ff-only
```

**为什么：** 只允许无冲突快进，拒绝意外生成合并提交。

**核对：** 检查更新记录。

### 13.19　取合并后的编号 ｜ A · Mac 本机

```bash
SHA=$(git rev-parse HEAD)
```

**为什么：** PR 合并后的提交号可能不同，按主分支实际编号选包。

**核对：** 下一步核对。

### 13.20　查找正确的运行 ｜ A · Mac 本机

```bash
gh run list --workflow enlab.yml --branch main --event push --commit "$SHA"
```

**为什么：** 按工作流、分支、事件、提交号四个条件筛选。

**核对：** 选择成功的运行，记录数字 ID。

### 13.21　填入运行 ID ｜ A · Mac 本机

```bash
RUN=123456789
```

**为什么：** 换成上一步的真实 ID，不是提交号。

**核对：** 变量用于下载唯一的一次成品。

### 13.22　查看构建日志 ｜ A · Mac 本机

```bash
gh run view "$RUN" --log | grep -F "$SHA.zip"
```

**为什么：** 筛选日志中的 ZIP 摘要行。

**核对：** 记下静态 ZIP 的 64 位摘要，不是 GitHub 外层 artifact 摘要。

### 13.23　填写可信摘要 ｜ A · Mac 本机

```bash
DIGEST=替换为CI日志里的64位摘要
```

**为什么：** 从 CI 记录取得比对基准。

**核对：** 后续脚本独立计算实际摘要。

### 13.24　隔离本次下载 ｜ A · Mac 本机

```bash
DIR="$HOME/enlab-releases/$SHA/$RUN"
```

**为什么：** 避免混入上次本地生成的 ZIP。

**核对：** 无输出。

### 13.25　创建目录 ｜ A · Mac 本机

```bash
mkdir -p "$DIR"
```

**为什么：** 准备保存构建成品。

**核对：** 无报错。

### 13.26　下载静态成品 ｜ A · Mac 本机

```bash
gh run download "$RUN" -n website -D "$DIR"
```

**为什么：** -n 选择产物名，-D 指定本机保存目录。

**核对：** 下载成功。若产物已过期，重新审批新的构建，不混用旧摘要。

### 13.27　指定文件 ｜ A · Mac 本机

```bash
ZIP="$DIR/$SHA.zip"
```

**为什么：** 选到内层网站 ZIP。

**核对：** 无输出。

### 13.28　核对成品 ｜ A · Mac 本机

```bash
shasum -a 256 "$ZIP"
```

**为什么：** 将下载结果与 CI 日志比对。

**核对：** 完全一致才继续。把摘要保存在发布记录中。

### 13.29　解压本地候选版 ｜ A · Mac 本机

```bash
unzip -q "$ZIP" -d "$DIR/preview"
```

**为什么：** 只供本机测试，真正发到生产的仍是原始 ZIP。

**核对：** 第一次解压到独立目录。

### 13.30　预览成品 ｜ A · Mac 本机

```bash
python3 -m http.server 8010 --bind 127.0.0.1 --directory "$DIR/preview"
```

**为什么：** 从成品目录启动服务，发现漏打包的资源。

**核对：** 浏览器验收后 Control + C。按 11 核实 VPS、DOMAIN 和 OLD，再执行下面一行，不能重新打包。

### 13.31　把审核过的包交给生产 ｜ A · Mac 本机

```bash
bash ops/promote.sh "$VPS" "$ZIP" "$DIGEST" "$OLD"
```

**为什么：** 发布助手再次校验摘要和实际旧版，复用第 11 节的安全检查。

**核对：** 执行 10 验收并记录。到此，Mac 负责开发和批准，GitHub 负责构建，云 VPS 独立提供服务。


