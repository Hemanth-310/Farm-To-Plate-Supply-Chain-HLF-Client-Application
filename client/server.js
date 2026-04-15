'use strict';

const grpc = require('@grpc/grpc-js');
const { connect, hash, signers } = require('@hyperledger/fabric-gateway');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const express = require('express');

const app = express();
app.use(express.json());

const channelName = 'farmtoplatechannel';
const chaincodeName = 'farmtoplatecc';
const mspId = 'Org1MSP';
const cryptoPath = '/home/hemanth/fabric-samples/test-network/organizations/peerOrganizations/org1.example.com';
const keyDirectoryPath = path.join(cryptoPath, 'users/User1@org1.example.com/msp/keystore');
const certDirectoryPath = path.join(cryptoPath, 'users/User1@org1.example.com/msp/signcerts');
const tlsCertPath = path.join(cryptoPath, 'peers/peer0.org1.example.com/tls/ca.crt');
const peerEndpoint = 'localhost:7051';

let contract;

async function connectToNetwork() {
    const tlsRootCert = fs.readFileSync(tlsCertPath);
    const credentials = grpc.credentials.createSsl(tlsRootCert);
    const client = new grpc.Client(peerEndpoint, credentials, {
        'grpc.ssl_target_name_override': 'peer0.org1.example.com',
    });
    const certFiles = fs.readdirSync(certDirectoryPath);
    const certificate = fs.readFileSync(path.join(certDirectoryPath, certFiles[0]));
    const keyFiles = fs.readdirSync(keyDirectoryPath);
    const privateKeyPem = fs.readFileSync(path.join(keyDirectoryPath, keyFiles[0]));
    const privateKey = crypto.createPrivateKey(privateKeyPem);
    const signer = signers.newPrivateKeySigner(privateKey);
    const gateway = connect({
        client,
        identity: { mspId, credentials: certificate },
        signer,
        hash: hash.sha256,
    });
    const network = gateway.getNetwork(channelName);
    contract = network.getContract(chaincodeName);
    console.log('Connected to Farm To Plate Network');
}

// GET all products
app.get('/products', async (req, res) => {
    try {
        const result = await contract.evaluateTransaction('GetAllProducts');
        res.json(JSON.parse(Buffer.from(result).toString()));
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// GET product by ID
app.get('/products/:id', async (req, res) => {
    try {
        const result = await contract.evaluateTransaction('ReadProduct', req.params.id);
        res.json(JSON.parse(Buffer.from(result).toString()));
    } catch (e) {
        res.status(404).json({ error: `Product ${req.params.id} not found` });
    }
});

// POST create product
app.post('/products', async (req, res) => {
    try {
        const { id, name, farmerId, farmLocation, harvestDate, quantity, unit, pricePerUnit } = req.body;
        const result = await contract.submitTransaction(
            'CreateProduct', id, name, farmerId, farmLocation,
            harvestDate, quantity, unit, pricePerUnit
        );
        res.json({ message: 'Product created', product: JSON.parse(Buffer.from(result).toString()) });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// PUT process product
app.put('/products/:id/process', async (req, res) => {
    try {
        const { processedBy, qualityGrade } = req.body;
        const result = await contract.submitTransaction('ProcessProduct', req.params.id, processedBy, qualityGrade);
        res.json({ message: 'Product processed', product: JSON.parse(Buffer.from(result).toString()) });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// PUT ship to retailer
app.put('/products/:id/ship', async (req, res) => {
    try {
        const { retailerId } = req.body;
        const result = await contract.submitTransaction('ShipToRetailer', req.params.id, retailerId);
        res.json({ message: 'Product shipped', product: JSON.parse(Buffer.from(result).toString()) });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// PUT receive at retailer
app.put('/products/:id/receive', async (req, res) => {
    try {
        const result = await contract.submitTransaction('ReceiveAtRetailer', req.params.id);
        res.json({ message: 'Product received', product: JSON.parse(Buffer.from(result).toString()) });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// PUT sell product
app.put('/products/:id/sell', async (req, res) => {
    try {
        const result = await contract.submitTransaction('SellProduct', req.params.id);
        res.json({ message: 'Product sold', product: JSON.parse(Buffer.from(result).toString()) });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// GET product history
app.get('/products/:id/history', async (req, res) => {
    try {
        const result = await contract.evaluateTransaction('GetProductHistory', req.params.id);
        res.json(JSON.parse(Buffer.from(result).toString()));
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// GET products by farmer
app.get('/products/farmer/:farmerId', async (req, res) => {
    try {
        const result = await contract.evaluateTransaction('GetProductsByFarmer', req.params.farmerId);
        res.json(JSON.parse(Buffer.from(result).toString()));
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// GET products by status
app.get('/products/status/:status', async (req, res) => {
    try {
        const result = await contract.evaluateTransaction('GetProductsByStatus', req.params.status);
        res.json(JSON.parse(Buffer.from(result).toString()));
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Start server
connectToNetwork().then(() => {
    app.listen(3000, () => {
        console.log('Farm To Plate REST API running on http://localhost:3000');
        console.log('Endpoints:');
        console.log('  GET    /products');
        console.log('  GET    /products/:id');
        console.log('  POST   /products');
        console.log('  PUT    /products/:id/process');
        console.log('  PUT    /products/:id/ship');
        console.log('  PUT    /products/:id/receive');
        console.log('  PUT    /products/:id/sell');
        console.log('  GET    /products/:id/history');
        console.log('  GET    /products/farmer/:farmerId');
        console.log('  GET    /products/status/:status');
    });
}).catch(console.error);
