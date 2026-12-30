# 数据来源与署名

本项目全部使用公开免费数据，无需 API Key。

## 地球模式

- **卫星影像**：Esri World Imagery — © Esri, Maxar, Earthstar Geographics
- **路网底图**：© OpenStreetMap contributors（ODbL 许可）
- **地形**：Re:Earth Terrain / Mapterhorn — CC BY 4.0；含 Protomaps / OpenStreetMap contributors (ODbL) 数据
- **洲界数据**：Natural Earth 1:110m Admin 0 Countries（按 CONTINENT 属性归组显示），公共领域
- **洋区边界**：Natural Earth 1:50m Geography Marine Polygons，公共领域；界面按四大洋筛选
- **板块边界与运动**：Peter Bird, PB2002 steps（2003），由 [fraxen/tectonicplates](https://github.com/fraxen/tectonicplates) 转换发布，Open Data Commons Attribution License 1.0；呈现汇聚、离散、转换类别及数据中的相对速度/方位
- **渲染引擎**：CesiumJS — Apache 2.0

## 太阳系模式

- **天体贴图**：Solar System Scope Textures — CC BY 4.0（https://www.solarsystemscope.com/textures/）
  - 主用 threejs.org 官方 planets 纹理（公共领域 / 见 three.js 示例资源）
  - 可替换为 Solar System Scope 高清版（需按其要求署名 CC BY 4.0）
- **渲染引擎**：three.js — MIT

## 天气与地名

- **天气数据**：Open-Meteo（非商业用途免 API Key，<10000 次/天）
- **地标简介**：内置精选地标词典（编写整理）
- **Nominatim**（OpenStreetMap 地理编码）— © OpenStreetMap contributors，ODbL
  - 公共实例限制：每应用最多 1 请求/秒，仅用户主动搜索时调用，禁止自动补全
  - 本项目内置词库与本地搜索历史优先，未命中才查询 Nominatim，并做 1 req/s 节流与缓存；自动补全仅使用本地数据

边界数据在用户开启相应图层时才加载，并优先写入浏览器 Cache Storage。公开影像不可用时切换到 OSM 底图；边界数据无法获取时，洲洋图层回退到内置简化教学轮廓。

## 许可说明

代码本身按项目声明开源；上述第三方数据遵循各自许可。部署到公网时请保留界面右下角署名面板。
