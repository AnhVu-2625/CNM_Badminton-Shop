export const store = {
  name: "Badminton Shop",
  address: "105 đường 3/2, Hải Châu, Đà Nẵng",
  phone: "0345678989",
};
const query = encodeURIComponent(store.address);
export const storeMapEmbed = `https://www.google.com/maps?q=${query}&output=embed`;
export const storeDirections = `https://www.google.com/maps/dir/?api=1&destination=${query}`;
