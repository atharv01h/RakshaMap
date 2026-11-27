/**
 * @file Official 28 States and 8 Union Territories of India with LGD & Census 2011 codes.
 * Centroids and bounding boxes are coarse administrative envelopes for viewport indexing.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

export interface IndiaStateSeed {
  id: string;
  name: string;
  code: string;
  lgdCode: number;
  census2011Code: string;
  type: "state" | "union_territory";
  capital: string;
  centroidLat: number;
  centroidLng: number;
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

export const INDIA_STATES_AND_UTS: IndiaStateSeed[] = [
  { id: "in-ap", name: "Andhra Pradesh", code: "AP", lgdCode: 28, census2011Code: "28", type: "state", capital: "Amaravati", centroidLat: 15.9129, centroidLng: 79.74, minLat: 12.62, maxLat: 19.15, minLng: 76.76, maxLng: 84.76 },
  { id: "in-ar", name: "Arunachal Pradesh", code: "AR", lgdCode: 12, census2011Code: "12", type: "state", capital: "Itanagar", centroidLat: 28.218, centroidLng: 94.7278, minLat: 26.64, maxLat: 29.45, minLng: 91.55, maxLng: 97.41 },
  { id: "in-as", name: "Assam", code: "AS", lgdCode: 18, census2011Code: "18", type: "state", capital: "Dispur", centroidLat: 26.2006, centroidLng: 92.9376, minLat: 24.13, maxLat: 27.98, minLng: 89.69, maxLng: 96.02 },
  { id: "in-br", name: "Bihar", code: "BR", lgdCode: 10, census2011Code: "10", type: "state", capital: "Patna", centroidLat: 25.0961, centroidLng: 85.3131, minLat: 24.33, maxLat: 27.52, minLng: 83.32, maxLng: 88.29 },
  { id: "in-cg", name: "Chhattisgarh", code: "CG", lgdCode: 22, census2011Code: "22", type: "state", capital: "Raipur", centroidLat: 21.2787, centroidLng: 81.8661, minLat: 17.78, maxLat: 24.11, minLng: 80.24, maxLng: 84.4 },
  { id: "in-ga", name: "Goa", code: "GA", lgdCode: 30, census2011Code: "30", type: "state", capital: "Panaji", centroidLat: 15.2993, centroidLng: 74.124, minLat: 14.9, maxLat: 15.8, minLng: 73.68, maxLng: 74.34 },
  { id: "in-gj", name: "Gujarat", code: "GJ", lgdCode: 24, census2011Code: "24", type: "state", capital: "Gandhinagar", centroidLat: 22.2587, centroidLng: 71.1924, minLat: 20.12, maxLat: 24.71, minLng: 68.16, maxLng: 74.48 },
  { id: "in-hr", name: "Haryana", code: "HR", lgdCode: 6, census2011Code: "06", type: "state", capital: "Chandigarh", centroidLat: 29.0588, centroidLng: 76.0856, minLat: 27.65, maxLat: 30.93, minLng: 74.46, maxLng: 77.6 },
  { id: "in-hp", name: "Himachal Pradesh", code: "HP", lgdCode: 2, census2011Code: "02", type: "state", capital: "Shimla", centroidLat: 31.1048, centroidLng: 77.1734, minLat: 30.38, maxLat: 33.25, minLng: 75.59, maxLng: 79.01 },
  { id: "in-jh", name: "Jharkhand", code: "JH", lgdCode: 20, census2011Code: "20", type: "state", capital: "Ranchi", centroidLat: 23.6102, centroidLng: 85.2799, minLat: 21.97, maxLat: 25.33, minLng: 83.33, maxLng: 87.95 },
  { id: "in-ka", name: "Karnataka", code: "KA", lgdCode: 29, census2011Code: "29", type: "state", capital: "Bengaluru", centroidLat: 15.3173, centroidLng: 75.7139, minLat: 11.59, maxLat: 18.45, minLng: 74.05, maxLng: 78.59 },
  { id: "in-kl", name: "Kerala", code: "KL", lgdCode: 32, census2011Code: "32", type: "state", capital: "Thiruvananthapuram", centroidLat: 10.8505, centroidLng: 76.2711, minLat: 8.29, maxLat: 12.79, minLng: 74.86, maxLng: 77.41 },
  { id: "in-mp", name: "Madhya Pradesh", code: "MP", lgdCode: 23, census2011Code: "23", type: "state", capital: "Bhopal", centroidLat: 22.9734, centroidLng: 78.6569, minLat: 21.08, maxLat: 26.87, minLng: 74.03, maxLng: 82.81 },
  { id: "in-mh", name: "Maharashtra", code: "MH", lgdCode: 27, census2011Code: "27", type: "state", capital: "Mumbai", centroidLat: 19.7515, centroidLng: 75.7139, minLat: 15.6, maxLat: 22.03, minLng: 72.65, maxLng: 80.9 },
  { id: "in-mn", name: "Manipur", code: "MN", lgdCode: 14, census2011Code: "14", type: "state", capital: "Imphal", centroidLat: 24.6637, centroidLng: 93.9063, minLat: 23.83, maxLat: 25.69, minLng: 93.03, maxLng: 94.78 },
  { id: "in-ml", name: "Meghalaya", code: "ML", lgdCode: 17, census2011Code: "17", type: "state", capital: "Shillong", centroidLat: 25.467, centroidLng: 91.3662, minLat: 25.03, maxLat: 26.12, minLng: 89.82, maxLng: 92.8 },
  { id: "in-mz", name: "Mizoram", code: "MZ", lgdCode: 15, census2011Code: "15", type: "state", capital: "Aizawl", centroidLat: 23.1645, centroidLng: 92.9376, minLat: 21.94, maxLat: 24.52, minLng: 92.26, maxLng: 93.44 },
  { id: "in-nl", name: "Nagaland", code: "NL", lgdCode: 13, census2011Code: "13", type: "state", capital: "Kohima", centroidLat: 26.1584, centroidLng: 94.5624, minLat: 25.2, maxLat: 27.04, minLng: 93.33, maxLng: 95.24 },
  { id: "in-od", name: "Odisha", code: "OD", lgdCode: 21, census2011Code: "21", type: "state", capital: "Bhubaneswar", centroidLat: 20.9517, centroidLng: 85.0985, minLat: 17.81, maxLat: 22.57, minLng: 81.37, maxLng: 87.49 },
  { id: "in-pb", name: "Punjab", code: "PB", lgdCode: 3, census2011Code: "03", type: "state", capital: "Chandigarh", centroidLat: 31.1471, centroidLng: 75.3412, minLat: 29.54, maxLat: 32.51, minLng: 73.88, maxLng: 76.93 },
  { id: "in-rj", name: "Rajasthan", code: "RJ", lgdCode: 8, census2011Code: "08", type: "state", capital: "Jaipur", centroidLat: 27.0238, centroidLng: 74.2179, minLat: 23.06, maxLat: 30.2, minLng: 69.5, maxLng: 78.28 },
  { id: "in-sk", name: "Sikkim", code: "SK", lgdCode: 11, census2011Code: "11", type: "state", capital: "Gangtok", centroidLat: 27.533, centroidLng: 88.5122, minLat: 27.07, maxLat: 28.13, minLng: 88.01, maxLng: 88.92 },
  { id: "in-tn", name: "Tamil Nadu", code: "TN", lgdCode: 33, census2011Code: "33", type: "state", capital: "Chennai", centroidLat: 11.1271, centroidLng: 78.6569, minLat: 8.08, maxLat: 13.56, minLng: 76.23, maxLng: 80.35 },
  { id: "in-tg", name: "Telangana", code: "TG", lgdCode: 36, census2011Code: "00", type: "state", capital: "Hyderabad", centroidLat: 18.1124, centroidLng: 79.0193, minLat: 15.84, maxLat: 19.92, minLng: 77.23, maxLng: 81.31 },
  { id: "in-tr", name: "Tripura", code: "TR", lgdCode: 16, census2011Code: "16", type: "state", capital: "Agartala", centroidLat: 23.9408, centroidLng: 91.9882, minLat: 22.94, maxLat: 24.53, minLng: 91.16, maxLng: 92.34 },
  { id: "in-up", name: "Uttar Pradesh", code: "UP", lgdCode: 9, census2011Code: "09", type: "state", capital: "Lucknow", centroidLat: 26.8467, centroidLng: 80.9462, minLat: 23.87, maxLat: 30.41, minLng: 77.08, maxLng: 84.64 },
  { id: "in-uk", name: "Uttarakhand", code: "UK", lgdCode: 5, census2011Code: "05", type: "state", capital: "Dehradun", centroidLat: 30.0668, centroidLng: 79.0193, minLat: 28.72, maxLat: 31.46, minLng: 77.57, maxLng: 81.04 },
  { id: "in-wb", name: "West Bengal", code: "WB", lgdCode: 19, census2011Code: "19", type: "state", capital: "Kolkata", centroidLat: 22.9868, centroidLng: 87.855, minLat: 21.53, maxLat: 27.22, minLng: 85.82, maxLng: 89.88 },
  // 8 Union Territories
  { id: "in-an", name: "Andaman and Nicobar Islands", code: "AN", lgdCode: 35, census2011Code: "35", type: "union_territory", capital: "Sri Vijaya Puram (Port Blair)", centroidLat: 11.7401, centroidLng: 92.6586, minLat: 6.75, maxLat: 13.68, minLng: 92.18, maxLng: 93.95 },
  { id: "in-ch", name: "Chandigarh", code: "CH", lgdCode: 4, census2011Code: "04", type: "union_territory", capital: "Chandigarh", centroidLat: 30.7333, centroidLng: 76.7794, minLat: 30.67, maxLat: 30.8, minLng: 76.7, maxLng: 76.85 },
  { id: "in-dh", name: "Dadra and Nagar Haveli and Daman and Diu", code: "DH", lgdCode: 38, census2011Code: "25/26", type: "union_territory", capital: "Daman", centroidLat: 20.3974, centroidLng: 72.8328, minLat: 20.04, maxLat: 20.76, minLng: 70.87, maxLng: 73.22 },
  { id: "in-dl", name: "Delhi (NCT)", code: "DL", lgdCode: 7, census2011Code: "07", type: "union_territory", capital: "New Delhi", centroidLat: 28.6139, centroidLng: 77.209, minLat: 28.4, maxLat: 28.88, minLng: 76.84, maxLng: 77.35 },
  { id: "in-jk", name: "Jammu and Kashmir", code: "JK", lgdCode: 1, census2011Code: "01", type: "union_territory", capital: "Srinagar / Jammu", centroidLat: 33.7782, centroidLng: 76.5762, minLat: 32.28, maxLat: 35.15, minLng: 73.76, maxLng: 77.15 },
  { id: "in-la", name: "Ladakh", code: "LA", lgdCode: 37, census2011Code: "00", type: "union_territory", capital: "Leh", centroidLat: 34.1526, centroidLng: 77.5771, minLat: 32.25, maxLat: 37.09, minLng: 75.8, maxLng: 79.95 },
  { id: "in-ld", name: "Lakshadweep", code: "LD", lgdCode: 31, census2011Code: "31", type: "union_territory", capital: "Kavaratti", centroidLat: 10.5667, centroidLng: 72.6417, minLat: 8.26, maxLat: 11.71, minLng: 71.88, maxLng: 73.72 },
  { id: "in-py", name: "Puducherry", code: "PY", lgdCode: 34, census2011Code: "34", type: "union_territory", capital: "Puducherry", centroidLat: 11.9416, centroidLng: 79.8083, minLat: 10.89, maxLat: 16.76, minLng: 75.49, maxLng: 82.25 },
];

