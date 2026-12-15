import type { BirthPlace } from '../types/archive';

export const PRESET_CITIES: BirthPlace[] = [
  // Taiwan
  { name: '台北', region: '台北市', country: '台灣', lat: 25.033, lng: 121.5654, timezone: 'Asia/Taipei' },
  { name: '新北', region: '新北市', country: '台灣', lat: 25.012, lng: 121.4657, timezone: 'Asia/Taipei' },
  { name: '基隆', region: '基隆市', country: '台灣', lat: 25.1276, lng: 121.7392, timezone: 'Asia/Taipei' },
  { name: '桃園', region: '桃園市', country: '台灣', lat: 24.9936, lng: 121.301, timezone: 'Asia/Taipei' },
  { name: '新竹', region: '新竹市', country: '台灣', lat: 24.8138, lng: 120.9675, timezone: 'Asia/Taipei' },
  { name: '苗栗', region: '苗栗縣', country: '台灣', lat: 24.5602, lng: 120.8214, timezone: 'Asia/Taipei' },
  { name: '台中', region: '台中市', country: '台灣', lat: 24.1477, lng: 120.6736, timezone: 'Asia/Taipei' },
  { name: '彰化', region: '彰化縣', country: '台灣', lat: 24.0518, lng: 120.5161, timezone: 'Asia/Taipei' },
  { name: '南投', region: '南投縣', country: '台灣', lat: 23.9609, lng: 120.9719, timezone: 'Asia/Taipei' },
  { name: '雲林', region: '雲林縣', country: '台灣', lat: 23.7092, lng: 120.4313, timezone: 'Asia/Taipei' },
  { name: '嘉義', region: '嘉義市', country: '台灣', lat: 23.4801, lng: 120.4491, timezone: 'Asia/Taipei' },
  { name: '台南', region: '台南市', country: '台灣', lat: 22.9997, lng: 120.227, timezone: 'Asia/Taipei' },
  { name: '高雄', region: '高雄市', country: '台灣', lat: 22.6273, lng: 120.3014, timezone: 'Asia/Taipei' },
  { name: '屏東', region: '屏東縣', country: '台灣', lat: 22.6762, lng: 120.4929, timezone: 'Asia/Taipei' },
  { name: '宜蘭', region: '宜蘭縣', country: '台灣', lat: 24.757, lng: 121.753, timezone: 'Asia/Taipei' },
  { name: '花蓮', region: '花蓮縣', country: '台灣', lat: 23.9872, lng: 121.6015, timezone: 'Asia/Taipei' },
  { name: '台東', region: '台東縣', country: '台灣', lat: 22.7583, lng: 121.1444, timezone: 'Asia/Taipei' },
  { name: '澎湖', region: '澎湖縣', country: '台灣', lat: 23.5712, lng: 119.5793, timezone: 'Asia/Taipei' },
  { name: '金門', region: '金門縣', country: '台灣', lat: 24.4493, lng: 118.3767, timezone: 'Asia/Taipei' },

  // Hong Kong & Macau
  { name: '香港', region: '香港特別行政區', country: '香港', lat: 22.3193, lng: 114.1694, timezone: 'Asia/Hong_Kong' },
  { name: '澳門', region: '澳門特別行政區', country: '澳門', lat: 22.1987, lng: 113.5439, timezone: 'Asia/Macau' },

  // East Asia
  { name: '上海', region: '上海市', country: '中國', lat: 31.2304, lng: 121.4737, timezone: 'Asia/Shanghai' },
  { name: '北京', region: '北京市', country: '中國', lat: 39.9042, lng: 116.4074, timezone: 'Asia/Shanghai' },
  { name: '廣州', region: '廣東省', country: '中國', lat: 23.1291, lng: 113.2644, timezone: 'Asia/Shanghai' },
  { name: '深圳', region: '廣東省', country: '中國', lat: 22.5431, lng: 114.0579, timezone: 'Asia/Shanghai' },
  { name: '成都', region: '四川省', country: '中國', lat: 30.5728, lng: 104.0668, timezone: 'Asia/Shanghai' },
  { name: '杭州', region: '浙江省', country: '中國', lat: 30.2741, lng: 120.1551, timezone: 'Asia/Shanghai' },
  { name: '東京', region: '東京都', country: '日本', lat: 35.6762, lng: 139.6503, timezone: 'Asia/Tokyo' },
  { name: '京都', region: '京都府', country: '日本', lat: 35.0116, lng: 135.7681, timezone: 'Asia/Tokyo' },
  { name: '大阪', region: '大阪府', country: '日本', lat: 34.6937, lng: 135.5023, timezone: 'Asia/Tokyo' },
  { name: '札幌', region: '北海道', country: '日本', lat: 43.0618, lng: 141.3545, timezone: 'Asia/Tokyo' },
  { name: '首爾', region: '首爾特別市', country: '南韓', lat: 37.5665, lng: 126.978, timezone: 'Asia/Seoul' },
  { name: '釜山', region: '釜山廣域市', country: '南韓', lat: 35.1796, lng: 129.0756, timezone: 'Asia/Seoul' },

  // Southeast Asia & Oceania
  { name: '新加坡', region: '新加坡', country: '新加坡', lat: 1.3521, lng: 103.8198, timezone: 'Asia/Singapore' },
  { name: '吉隆坡', region: '聯邦直轄區', country: '馬來西亞', lat: 3.139, lng: 101.6869, timezone: 'Asia/Kuala_Lumpur' },
  { name: '檳城', region: '檳城州', country: '馬來西亞', lat: 5.4141, lng: 100.3288, timezone: 'Asia/Kuala_Lumpur' },
  { name: '曼谷', region: '曼谷', country: '泰國', lat: 13.7563, lng: 100.5018, timezone: 'Asia/Bangkok' },
  { name: '雪梨', region: '新南威爾斯', country: '澳洲', lat: -33.8688, lng: 151.2093, timezone: 'Australia/Sydney' },
  { name: '墨爾本', region: '維多利亞', country: '澳洲', lat: -37.8136, lng: 144.9631, timezone: 'Australia/Melbourne' },
  { name: '奧克蘭', region: '奧克蘭', country: '紐西蘭', lat: -36.8485, lng: 174.7633, timezone: 'Pacific/Auckland' },

  // Europe
  { name: '倫敦', region: '格林威治天文台', country: '英國', lat: 51.4769, lng: -0.0005, timezone: 'Europe/London' },
  { name: '巴黎', region: '法蘭西島', country: '法國', lat: 48.8566, lng: 2.3522, timezone: 'Europe/Paris' },
  { name: '柏林', region: '柏林', country: '德國', lat: 52.52, lng: 13.405, timezone: 'Europe/Berlin' },
  { name: '蘇黎世', region: '蘇黎世', country: '瑞士', lat: 47.3769, lng: 8.5417, timezone: 'Europe/Zurich' },
  { name: '阿姆斯特丹', region: '北荷蘭', country: '荷蘭', lat: 52.3676, lng: 4.9041, timezone: 'Europe/Amsterdam' },
  { name: '羅馬', region: '拉齊奧', country: '義大利', lat: 41.9028, lng: 12.4964, timezone: 'Europe/Rome' },
  { name: '馬德里', region: '馬德里', country: '西班牙', lat: 40.4168, lng: -3.7038, timezone: 'Europe/Madrid' },
  { name: '維也納', region: '維也納', country: '奧地利', lat: 48.2082, lng: 16.3738, timezone: 'Europe/Vienna' },

  // North America
  { name: '紐約', region: '紐約州', country: '美國', lat: 40.7128, lng: -74.006, timezone: 'America/New_York' },
  { name: '波士頓', region: '麻薩諸塞州', country: '美國', lat: 42.3601, lng: -71.0589, timezone: 'America/New_York' },
  { name: '芝加哥', region: '伊利諾州', country: '美國', lat: 41.8781, lng: -87.6298, timezone: 'America/Chicago' },
  { name: '洛杉磯', region: '加州', country: '美國', lat: 34.0522, lng: -118.2437, timezone: 'America/Los_Angeles' },
  { name: '舊金山', region: '加州', country: '美國', lat: 37.7749, lng: -122.4194, timezone: 'America/Los_Angeles' },
  { name: '西雅圖', region: '華盛頓州', country: '美國', lat: 47.6062, lng: -122.3321, timezone: 'America/Los_Angeles' },
  { name: '溫哥華', region: '卑詩省', country: '加拿大', lat: 49.2827, lng: -123.1207, timezone: 'America/Vancouver' },
  { name: '多倫多', region: '安大略省', country: '加拿大', lat: 43.6532, lng: -79.3832, timezone: 'America/Toronto' },
];

export const DEFAULT_BIRTH_PLACE = PRESET_CITIES[0]; // 台北
