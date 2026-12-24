# ENlab_ 在 Ubuntu 上用 Docker 部署

这套部署适用于域名直连 Ubuntu 云服务器，服务器的 TCP 80 和 443 可以交给 Caddy。部署包自带静态网站，Docker Compose 会启动一个 Caddy 容器，自动申请和续期 HTTPS 证书。

此包默认供个人使用，全站使用同一登录账号 `enlab`，包括 `/#/admin`。登录后可以打开管理界面，未区分管理员和学员。课程、资料和进度保存在各浏览器本地，不会通过 VPS 同步。只上传 Docker 包，不要公开源码包、配置目录或 .env。

## 1. 准备域名和服务器

1. 在 DNS 管理后台将目标域名的 **A 记录**指向服务器公网 IPv4。例如，给 `enlab.example.com` 添加主机记录 `enlab`。只有服务器具备可从公网访问的 IPv6 时才设置 AAAA，已有指向旧地址的 AAAA 需一并核对。
2. 在云服务器安全组允许公网入站 **TCP 80、443**。
3. 登录服务器，确认 80 和 443 的占用情况。已有反向代理在监听这些端口时，让原代理继续处理域名和 HTTPS，部署前先规划接入方式。
4. 安装 Docker Engine 和 Docker Compose 插件。已有 Docker 的服务器可先运行下面的检查命令。首次安装请按 Docker 的 Ubuntu 官方 apt 仓库步骤安装。 [Docker 官方安装说明](https://docs.docker.com/engine/install/ubuntu/#install-using-the-apt-repository)

```bash
sudo docker version
sudo docker compose version
sudo ss -ltnp '( sport = :80 or sport = :443 )'
```

## 2. 上传并启动

从本机上传完整的 `ENlab-Docker.zip`。把示例中的用户名和 IP 改成你的 SSH 登录信息。

```bash
scp ENlab-Docker.zip ubuntu@你的服务器公网IP:~/
ssh ubuntu@你的服务器公网IP
```

在服务器上执行：

```bash
sudo apt install -y unzip
unzip ~/ENlab-Docker.zip -d ~/enlab
cd ~/enlab
# 首次安装，在终端交互输入两次新的站点密码，记录输出的哈希值
sudo docker run --rm -it caddy:2.11.9-alpine caddy hash-password
umask 077
cp -n env.example .env
chmod 600 .env
nano .env
```

把 `ENLAB_DOMAIN` 改成你实际使用的域名。只填域名，不带 `https://`、端口或路径。

```dotenv
ENLAB_DOMAIN=enlab.example.com
ENLAB_HASH='此处替换为上一步输出的完整 bcrypt 哈希，保留单引号'
```

保存后验证配置并启动：

```bash
sudo docker compose config -q
sudo docker compose run --rm --no-deps caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
sudo docker compose up -d
sudo docker compose ps
sudo docker compose logs --tail=80 caddy
```

以上检查成功后，验证 HTTP 跳转、匿名拒绝和登录访问（依次应为 308、401、200）。将下方域名替换为实际域名，最后一条在终端提示时输入站点密码：

```bash
curl -I http://enlab.example.com/
curl -I https://enlab.example.com/
curl -I -u enlab https://enlab.example.com/
```

在浏览器打开 `https://你的域名/#/home`。使用 enlab 和刚才设置的站点密码登录。首次签发前，DNS 需要解析到服务器，公网需要能访问 80 和 443。证书存于 Compose 的 `caddy_data` 卷，后续更新时请保留该卷。 [Caddy 自动 HTTPS 文档](https://caddyserver.com/docs/automatic-https#overview)

## 3. 更新与回滚

常规网站更新可以使用最新版 `Type-Learn-static-site.zip`。上传后，在服务器的原部署目录操作：

```bash
cd ~/enlab
release_dir=$(mktemp -d ./site-update.XXXXXX)
unzip ~/Type-Learn-static-site.zip -d "$release_dir"
test -f "$release_dir/index.html"
```

确认解压和文件检查都成功后，再切换目录：

```bash
mv site "site.backup-$(date +%Y%m%d-%H%M%S)"
mv "$release_dir" site
sudo docker compose up -d --force-recreate
```

如果需要回滚，将当前 `site` 移到另一个名称，将对应的备份目录改回 `site`，再执行一次 `sudo docker compose up -d --force-recreate`。重新创建容器可让 Caddy 挂载替换后的目录。保留原 `.env` 和证书数据卷。

## 4. 常见问题

- **域名访问超时**：检查 A/AAAA 记录、云安全组、主机防火墙，以及 `docker compose ps` 中的端口映射。
- **HTTPS 证书还没签发**：查看 Caddy 日志，先核对 DNS 指向、80/443 是否公网可达和端口是否已有其他服务占用。
- **旧学习记录没出现在新域名**：课程、资料和学习进度按浏览器及网站来源存储。本地预览和公网域名属于不同来源，数据不会自动迁移。迁移前可从「资料」下载原文件，并另行保存自建课程文本。
- **OCR 或转写无法使用**：检查访问网站的浏览器是否能连接识别依赖的 CDN 和模型服务。服务器端无需另装 OCR 或转写服务。音频转写确认后会进入课程的句子编辑区，再保存课程即可保留这些句子。音标字典已打包在站点中。
