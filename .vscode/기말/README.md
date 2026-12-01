# 声画

一个手机竖屏的声控艺术网页。用 VS Code 打开解压后的文件夹，在终端运行下面的命令。需要 Node.js，无需安装项目依赖。

```sh
node serve.mjs
```

浏览器打开 `http://127.0.0.1:8000`。端口被占用时可用 `node serve.mjs 8080`。

- 点画面切换《星月夜》《神奈川冲浪里》或《睡莲》
- 鼠标在画面上移动时，画作会向相反方向轻轻移动；边缘带柔焦效果
- 点「选音源」播放内置循环音乐、选择本机音频文件，或启用麦克风
- 选「现场声音」后，可额外开启 ml5.js 语音指令。说英文 `stop` 暂停画面，说 `go` 继续
- 两端打开项目并输入同一个房间码，p5.party 同步归一化音量，最响的音源决定画面速度。音频文件和麦克风数据在本机处理

手机竖屏界面可在 Chrome 或 Edge 的设备工具栏预览。真实手机使用麦克风时，从 HTTPS 页面打开项目。语音模型和多人房间需要联网。

## 文件

- `index.html` 和 `style.css` 页面与手机样式
- `art.js` 绘画动画和粒子。修改 `SPEED_RANGE` 可调整音量映射的速度范围
- `sound.js` 麦克风、音乐播放与音量分析
- `app.js` 选择窗口、ml5.js 指令与 p5.party 同步
- `serve.mjs` 用于本机开发预览的 JavaScript 服务

## 作品与依赖

- [梵高《星月夜》](https://commons.wikimedia.org/wiki/File:Van_Gogh_-_Starry_Night_-_Google_Art_Project.jpg)
- [葛饰北斋《神奈川冲浪里》](https://commons.wikimedia.org/wiki/File:Katsushika_Hokusai_-_The_Great_Wave_off_the_Coast_of_Kanagawa.jpg)
- [莫奈《睡莲》](https://commons.wikimedia.org/wiki/File:Claude_Monet_-_Water_Lilies_-_Google_Art_Project.jpg)
- [ml5.js 1.4.0](https://github.com/ml5js/ml5-next-gen) 和 [p5.party 0.16.0](https://github.com/jbakse/p5.party)

内置音乐由 `sound.js` 合成。
