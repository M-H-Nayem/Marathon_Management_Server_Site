const express = require("express");
const cors = require("cors");

let admin = require("firebase-admin");
let serviceAccount = require("./firebase_admin_key.json");

const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
require("dotenv").config();
const port = process.env.PORT || 5000;
const app = express();

app.use(cors());
app.use(express.json());

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@practiceproject.bqp75eo.mongodb.net/?retryWrites=true&w=majority&appName=PracticeProject`;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

let verifyFirebaseToken = async (req, res, next) => {
  let authHeader = req?.headers?.authorization;

  if (!authHeader) {
    return res
      .status(401)
      .send({ message: "tumar tho mia token nai jaw jaw vago" });
  }

  let token = authHeader.split(" ")[1];

  try {
    let decoded = await admin.auth().verifyIdToken(token);
    console.log("decoded token ", decoded);
    req.decoded = decoded;
    next();
  } catch (error) {
    return res.status(401).send({ message: "chur vai, Lav nai " });
  }
};

let verifyEmail = async (req, res, next) => {
  if (req.query.email !== req.decoded.email) {
    return res
      .status(403)
      .send({ message: "token ache magar email tik nai jaw mia " });
  }
  next();
};

async function run() {
  try {
    let marathonCollection = client.db("All-Marathons").collection("Marathons");
    let marathonApplyCollection = client
      .db("All-Marathons")
      .collection("Marathons-Apply");

    // await client.connect();
    // await client.db("admin").command({ ping: 1 });
    // console.log(
    //   "Pinged your deployment. You successfully connected to MongoDB!"
   

    app.get("/", (req, res) => {
      res.send("Marathon Server Side is ready");
    });

    app.get(
      "/marathons",
      verifyFirebaseToken,
      verifyEmail,
      async (req, res) => {
        let { sort } = req.query;
        // let { email } = req.query;
        console.log(sort);
        // console.log(email);
        let sortFilter = {};
        if (sort === "asc") {
          sortFilter = { regi_start: -1 };
        }
        if (sort === "desc") {
          sortFilter = { regi_start: 1 };
        }
        let result = await marathonCollection.find().sort(sortFilter).toArray();
        res.send(result);
      }
    );

    app.get("/marathons-limit", async (req, res) => {
      let result = await marathonCollection.find().limit(6).toArray();
      res.send(result);
    });

    app.get("/marathons-apply", async (req, res) => {
      let result = await marathonApplyCollection.find().toArray();
      res.send(result);
    });

    app.get("/marathons/:id", async (req, res) => {
      console.log(req.params);
      let id = req.params.id;
      let query = { _id: new ObjectId(id) };
      let result = await marathonCollection.findOne(query);
      res.send(result);
    });

    app.get("/marathons-apply/:id", async (req, res) => {
      console.log(req.params);
      let id = req.params.id;
      let query = { _id: new ObjectId(id) };
      let result = await marathonApplyCollection.findOne(query);
      res.send(result);
    });

    app.get("/marathons/application/:id",verifyFirebaseToken, async (req, res) => {
      let applyId = req.params.id
      let query = { mainId: applyId }
      let result = await marathonApplyCollection.find(query).toArray()
      res.send(result)

    })

    app.get(
      "/my-marathons",
      verifyFirebaseToken,
      verifyEmail,
      async (req, res) => {
        let email = req.query.email;
        let query = { email: email };

        // if (email !== req.decoded.email) {
        //   return res.status(403).message({ message: "tmi chur" });
        // }

        let result = await marathonCollection.find(query).toArray();
        res.send(result);
      }
    );

    app.get(
      "/my-marathons-apply",
      verifyFirebaseToken,
      verifyEmail,
      async (req, res) => {
        let { searchQuery } = req.query;
        // console.log(searchQuery);
        let email = req.query.email;
        let query = { email: email };
        if (searchQuery) {
          query = {
            $and: [
              { email: email },
              { title: { $regex: searchQuery, $options: "i" } },
            ],
          };
        }

        let result = await marathonApplyCollection.find(query).toArray();

        for (let Apply of result) {
          let mainId = Apply.mainId;
          console.log(mainId);
          let applyQuery = { _id: new ObjectId(mainId) };
          let apply = await marathonCollection.findOne(applyQuery);
          // console.log( "from here",Apply ,apply);
          Apply.image = apply.image;
          Apply.location = apply.location;
          Apply.distance = apply.distance;
          Apply.description = apply.description;
          Apply.marathon_start = apply.marathon_start;
        }
        res.send(result);
      }
    );

    app.post("/marathons", async (req, res) => {
      let newMarathon = req.body;
      console.log(newMarathon);
      let result = await marathonCollection.insertOne(newMarathon);
      res.send(result);
    });
    app.post("/marathons-apply", async (req, res) => {
      let marathonApply = req.body;
      console.log(marathonApply);
      let result = await marathonApplyCollection.insertOne(marathonApply);
      res.send(result);
    });

    app.put("/marathons/:id", async (req, res) => {
      let id = req.params.id;
      let query = { _id: new ObjectId(id) };
      let options = { upsert: true };
      let updateInfo = req.body;
      let updateDoc = {
        $set: updateInfo,
      };
      let result = await marathonCollection.updateOne(
        query,
        updateDoc,
        options
      );
      res.send(result);
    });
    app.put("/marathons-apply/:id", async (req, res) => {
      let id = req.params.id;
      let query = { _id: new ObjectId(id) };
      let options = { upsert: true };
      let updateInfo = req.body;
      let updateDoc = {
        $set: updateInfo,
      };
      let result = await marathonApplyCollection.updateOne(
        query,
        updateDoc,
        options
      );
      res.send(result);
    });

    app.delete("/marathons/:id", async (req, res) => {
      let id = req.params.id;
      let query = { _id: new ObjectId(id) };
      let result = await marathonCollection.deleteOne(query);
      res.send(result);
    });
    app.delete("/marathons-apply/:id", async (req, res) => {
      let id = req.params.id;
      let query = { _id: new ObjectId(id) };
      let result = await marathonApplyCollection.deleteOne(query);
      res.send(result);
    });
  } finally {
  }
}
run().catch(console.dir);

app.listen(port, () => {
  console.log(`Example app listening on port ${port}`);
});
