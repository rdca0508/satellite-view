// 小学教学概念索引：概念名 → 演示动作 + 白话讲解
// action: 'demo'（内置演示函数）| 'fly'（定位坐标）| 'text'（仅文字）
export const CONCEPTS = [
  // A. 地球与地图
  { id: 'graticule', name: '经纬线', alias: ['经线', '纬线', '经纬网', '网线'], cat: '地球与地图', action: 'demo', demo: 'graticule',
    text: '经线连接南极和北极，指示南北方向；纬线和赤道平行，指示东西方向。它们在地球表面交织成网，能帮我们确定任何一个地方的位置。' },
  { id: 'equator', name: '赤道', alias: ['0度纬线'], cat: '地球与地图', action: 'demo', demo: 'equator',
    text: '赤道是地球中间最长的一条纬线，纬度是0度。它把地球分成南半球和北半球。赤道附近终年炎热，因为太阳几乎直射这里。' },
  { id: 'prime', name: '本初子午线', alias: ['0度经线', '格林尼治'], cat: '地球与地图', action: 'fly', lon: -0.128, lat: 51.507, h: 2000,
    text: '本初子午线是通过英国格林尼治天文台的0度经线。人们规定以它为起点，向东向西各分180度，这就是经度。' },
  { id: 'tropics', name: '南北回归线', alias: ['回归线', '北回归线', '南回归线'], cat: '地球与地图', action: 'demo', demo: 'tropics',
    text: '北回归线在北纬23.5度，南回归线在南纬23.5度。太阳直射点最北到北回归线，最南到南回归线，所以这两个地方之间最热。' },
  { id: 'polar', name: '南北极圈', alias: ['极圈', '北极圈', '南极圈'], cat: '地球与地图', action: 'demo', demo: 'polar',
    text: '北极圈在北纬66.5度，南极圈在南纬66.5度。极圈以内会出现极昼和极夜：夏天太阳整天不落，冬天整天不出。' },
  { id: 'shape', name: '地球的形状', alias: ['地球是圆的', '球体'], cat: '地球与地图', action: 'demo', demo: 'shape',
    text: '地球是一个接近正球的球体，赤道略鼓、两极稍扁。我们平时看到地面是平的，是因为地球太大了。' },
  { id: 'continents', name: '七大洲', alias: ['大洲', '洲'], cat: '地球与地图', action: 'text',
    text: '地球上的陆地分成七大洲：亚洲、非洲、北美洲、南美洲、南极洲、欧洲、大洋洲。亚洲最大，大洋洲最小。' },
  { id: 'oceans', name: '四大洋', alias: ['大洋', '海洋'], cat: '地球与地图', action: 'text',
    text: '地球上的海洋分成四大洋：太平洋、大西洋、印度洋、北冰洋。太平洋最大最深，北冰洋最小最浅。' },
  { id: 'mountain', name: '地形：山地', alias: ['山脉', '高山', '山地'], cat: '地球与地图', action: 'demo', demo: 'mountain',
    text: '山地海拔高、坡度陡。珠穆朗玛峰是世界最高峰，海拔约8849米，位于中国和尼泊尔交界处。' },
  { id: 'plain', name: '地形：平原', alias: ['平原'], cat: '地球与地图', action: 'demo', demo: 'plain',
    text: '平原海拔较低、地面平坦开阔，适合种地、修路和建城市。华北平原就是我国最大的平原之一。' },
  { id: 'altitude', name: '海拔', alias: ['高度', '高程'], cat: '地球与地图', action: 'demo', demo: 'altitude',
    text: '海拔就是某个地方高出海平面的高度。珠峰海拔约8849米，意思是它比海平面高8849米。HUD上的"高度"就是相机离地面的距离。' },
  { id: 'scale', name: '地图比例尺', alias: ['比例尺', '缩放'], cat: '地球与地图', action: 'demo', demo: 'scale',
    text: '地图比例尺表示图上距离和实际距离的比例。在电子地图上，滚轮放大缩小就相当于改变比例尺：放大看得细，缩小看得广。' },

  // B. 地球运动
  { id: 'daynight', name: '昼夜交替', alias: ['白天黑夜', '昼夜', '晨昏线'], cat: '地球运动', action: 'demo', demo: 'daynight',
    text: '地球自己旋转叫自转，转一圈约24小时。朝向太阳的一面是白天，背对太阳的一面是黑夜。地球不停自转，就有了白天和黑夜的交替。' },
  { id: 'rotate', name: '地球自转', alias: ['自转'], cat: '地球运动', action: 'demo', demo: 'rotate',
    text: '地球绕着自己的轴旋转，叫自转，方向是自西向东，转一圈约24小时。我们每天看到太阳东升西落，就是地球自转造成的。' },
  { id: 'revolve', name: '地球公转', alias: ['公转'], cat: '地球运动', action: 'demo', demo: 'revolve',
    text: '地球绕着太阳转，叫公转，转一圈是一年。地球的轴是倾斜的，倾斜方向始终不变，这才有了春夏秋冬。' },
  { id: 'seasons', name: '四季形成', alias: ['春夏秋冬', '四季'], cat: '地球运动', action: 'demo', demo: 'seasons',
    text: '因为地轴倾斜着23.5度，地球公转时，太阳直射点在南北回归线之间来回移动。太阳直射北半球时我们这里是夏天，直射南半球时我们这里是冬天。' },
  { id: 'timezone', name: '时差', alias: ['时区', '时差'], cat: '地球运动', action: 'demo', demo: 'timezone',
    text: '地球自西向东转，东边先看到日出，所以东边时间比西边早。北京比纽约早约13小时：当北京是晚上，纽约可能是清晨。' },
  { id: 'polar_day', name: '极昼极夜', alias: ['极昼', '极夜'], cat: '地球运动', action: 'demo', demo: 'polar_day',
    text: '在北极圈以内，夏天太阳整天不落叫极昼，冬天整天不出叫极夜。这是因为地轴倾斜，极地长时间朝向或背对太阳。' },
  { id: 'sunrise', name: '日出日落', alias: ['日出', '日落'], cat: '地球运动', action: 'demo', demo: 'sunrise',
    text: '太阳每天从东方升起、西方落下，其实是地球自西向东自转造成的。日出日落的时间还会随季节变化。' },
  { id: 'daylength', name: '昼夜长短', alias: ['昼长夜短'], cat: '地球运动', action: 'text',
    text: '夏天白天长、夜晚短，冬天相反，越靠近两极差别越大。赤道附近全年昼夜几乎一样长。' },

  // C. 太阳系
  { id: 'solarfamily', name: '太阳系大家族', alias: ['太阳系'], cat: '太阳系', action: 'demo', demo: 'solar_overview',
    text: '太阳系以太阳为中心，有八大行星绕着它转，还有卫星、矮行星等。我们生活的地球就是其中一颗行星。' },
  { id: 'eightplanets', name: '八大行星', alias: ['行星'], cat: '太阳系', action: 'demo', demo: 'eightplanets',
    text: '八大行星按离太阳由近到远是：水星、金星、地球、火星、木星、土星、天王星、海王星。前四颗是岩石行星，后四颗是气体巨行星。' },
  { id: 'order', name: '行星顺序', alias: ['离太阳远近'], cat: '太阳系', action: 'demo', demo: 'order',
    text: '离太阳越近，公转一圈越快：水星88天，地球365天，海王星要165年。行星越远，一年就越长。' },
  { id: 'earthplanet', name: '地球是行星', alias: [], cat: '太阳系', action: 'demo', demo: 'earth_focus',
    text: '地球是一颗行星，它自己不发光，靠反射太阳光才被看见。地球绕太阳转，同时自己也在转。' },
  { id: 'moonsat', name: '月球是卫星', alias: ['月亮', '卫星'], cat: '太阳系', action: 'demo', demo: 'moon_focus',
    text: '月球绕着地球转，是地球唯一的天然卫星。它自己不发光，我们看到的月亮是它反射的太阳光。月球还影响地球上的潮汐。' },
  { id: 'jupitersats', name: '行星卫星', alias: ['木卫', '伽利略卫星'], cat: '太阳系', action: 'demo', demo: 'jupiter_focus',
    text: '很多行星都有卫星。木星至少有95颗卫星，其中最大的四颗叫伽利略卫星，用望远镜就能看到。' },
  { id: 'saturnring', name: '土星环', alias: ['土星光环'], cat: '太阳系', action: 'demo', demo: 'saturn_focus',
    text: '土星有一圈漂亮的光环，主要由冰块和碎石组成。光环很宽但非常薄，从侧面看几乎是一条线。' },
  { id: 'realscale', name: '真实比例', alias: ['比例', '尺度'], cat: '太阳系', action: 'demo', demo: 'realscale',
    text: '为了看清行星，演示里的大小和距离都放大或缩小了，这叫示意比例。真实情况下，行星之间的距离远得多，行星本身小得像针尖。' },
];

export const CATEGORIES = ['地球与地图', '地球运动', '太阳系'];

// 按名称/别名查找概念
export function findConcept(query) {
  const q = query.trim().toLowerCase();
  return CONCEPTS.find((c) => c.name.toLowerCase() === q || (c.alias || []).some((a) => a.toLowerCase() === q)) || null;
}
