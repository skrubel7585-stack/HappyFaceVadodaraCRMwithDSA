const Donor = require('./models/Donor');

const donorData = {
  donorid: require('uuid').v4(),
  title: "Mr.",
  firstname: "Taniya",
  lastname: "Ahmed",
  emailid: "taniya@example.com",
  phone: "017XXXXXXXX",
  address: "123, Some Street",
  idtype: "NID",
  idnumber: "1234567890",
  city: "Dhaka",
  state: "Dhaka",
  password: "123456" // plain password, will be hashed automatically
};

async function saveDonor() {
  try {
    const donor = await Donor.create(donorData);
    console.log("Donor saved ✅", donor);
  } catch (err) {
    console.error("Error saving donor ❌", err);
  }
}

saveDonor();