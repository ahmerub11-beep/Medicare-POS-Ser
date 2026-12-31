const mongoose = require("mongoose");
const dns = require("dns");

const MONGODB_USERNAME = process.env.MONGODB_USERNAME;
const MONGODB_PASSWORD = process.env.MONGODB_PASSWORD || process.env.MONGO_PASSWORD;
const DB_NAME = process.env.DB_NAME;
const ATLAS_HOST = "cluster0.dmcfpn2.mongodb.net";
const ATLAS_SRV_HOST = `_mongodb._tcp.${ATLAS_HOST}`;

const resolveAtlasDns = async () => {
    dns.setServers(["1.1.1.1", "8.8.8.8"]);
    await Promise.all([
        dns.promises.resolveTxt(ATLAS_HOST),
        dns.promises.resolveSrv(ATLAS_SRV_HOST),
    ]);
};

const connectDB = async () => {

    try {
        await resolveAtlasDns();
        await mongoose.connect(`mongodb+srv://${MONGODB_USERNAME}:${MONGODB_PASSWORD}@cluster0.dmcfpn2.mongodb.net/?appName=Cluster0`, {
            dbName: DB_NAME,

        })
        console.log("MongoDB connected");
    } catch (error) {
        console.log(error);
        process.exit(1);
    }
};
module.exports = { connectDB };






