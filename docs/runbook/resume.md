# 个人简历与证书

站长从头像菜单打开 `/resume`，可把这个固定地址发给招聘方。页面本身只有访问码表单。简历姓名、邮箱、图片与文件清单均从受保护的 API 加载。页面禁止索引，不列入站点地图和 PWA。访客可查看原图并打印正文，已下载的副本无法远程撤回。应单独传递访问码，发布前核实每张原图的可见范围。

## 权限

- `/api/v1/resume/profile` 与 `/api/v1/resume/media/{id}` 每次核实站长会话或本版访客票据。图片只接受当前版本清单内的标识。所有响应为 private、no-store。
- `POST /api/v1/resume/login` 接收六位数字字符串，需 `X-Resume-Request: 1`。独立的 HttpOnly、Strict Cookie 仅用于简历路径，生产强制 HTTPS，两小时失效，API 重启或换版即失效。退出为同样请求头下的 POST logout。不能访问站长、家庭、学习进度或股票工作台。
- 每 IP 每十分钟最多五次验证。独立的简历计数器一小时内累计十次失败锁定一小时，成功清零，单实例重启清零。站长登录不受影响。访问码不得复用站长密码。

## 上传与恢复

1. 发布代码后先验证匿名读取被拒。仓库和镜像只含程序。私有资料、原图、访问码、Cookie、备份与真实请求体禁止入库、截图或输出到日志。
2. 站长登录后经 HTTPS 向 `/api/v1/admin/uploads/resume/{version}` 上传，必须带 `X-OneNova-Owner: 1`。version 是新 UUID。先 PUT `media/{id}`，每件最多 10 MiB，逐件核对返回的 SHA-256。full 为 JPEG 原图，proof 为 WebP 预览，mini 为 WebP 缩略图，photo 为 WebP 肖像或项目图，标识后接连字符和一至六位数字。同版同名只接受相同字节。
3. 以 [前端模型](../../apps/portal-web/src/features/resume/model.ts)校验个人资料。POST `publish` 提交 JSON，含 expected（首次为 null，此后为当前版本 UUID）、pin、profile、images（全部允许访问的标识）。只在所有文件到齐且版本一致后原子替换 current。409 时停止覆盖，核实当前版本和缺件。保留本地私有源文件、清单与版本号。发布后核实站长直达、访客凭码进入、原图、退出及禁止跨权限访问。
4. 迁移 PrivateResumeBlobs 仅新增 content.resume_blobs 表。每张图片与 current 索引分别加密，写入时以事务锁和旧密文比对防止并发替换。不需要上传目录写权限。使用独立 Data Protection 目录 RESUME_KEY_ROOT，未配置时取持久密钥卷 FAMILY_KEY_ROOT 下独立的 resume-v1 子目录，禁止读写其他密钥。索引含 PBKDF2 哈希，索引和图片分用途加密。分别备份专表与简历密钥目录。恢复时停写，恢复匹配版本的密文和简历密钥并核对权限，读失败不初始化空资料。旧版只保留在服务器存储，不能从 URL 选择。常规换码或回退通过新 UUID 和新访问码重发已核实资料。首次文件版未成功发布任何资料，无存量索引需要迁移。旧库恢复须先补齐迁移，无 current 时停止对外提供资料。回滚镜像保留表和密钥，不执行 Down。
