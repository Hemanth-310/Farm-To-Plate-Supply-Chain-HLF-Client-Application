'use strict';

const grpc = require('@grpc/grpc-js');
const { connect, hash, signers } = require('@hyperledger/fabric-gateway');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const channelName = 'farmtoplatechannel';
const chaincodeName = 'farmtoplatecc';
const mspId = 'Org1MSP';
const cryptoPath = '/home/hemanth/fabric-samples/test-network/organizations/peerOrganizations/org1.example.com';
const keyDirectoryPath = path.join(cryptoPath, 'users/User1@org1.example.com/msp/keystore');
const certDirectoryPath = path.join(cryptoPath, 'users/User1@org1.example.com/msp/signcerts');
const tlsCertPath = path.join(cryptoPath, 'peers/peer0.org1.example.com/tls/ca.crt');
const peerEndpoint = 'localhost:7051';

async function main() {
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

    try {
        const network = gateway.getNetwork(channelName);
        const contract = network.getContract(chaincodeName);

        console.log('\n=== Farm To Plate Supply Chain Client ===\n');

        console.log('--> Query: GetAllProducts');
        const allProducts = await contract.evaluateTransaction('GetAllProducts');
        const products = JSON.parse(Buffer.from(allProducts).toString());
        console.log('Found', products.length, 'products');
        products.forEach(p => console.log(' ', p.ID, p.Name, p.Status));

        console.log('\n--> Submit: CreateProduct - Mango');
        await contract.submitTransaction('CreateProduct','PROD005','Mango','FARMER003','Madurai','2026-04-15','200','kg','50');
        console.log('*** Mango created');

        console.log('\n--> Submit: ProcessProduct - PROD002');
        await contract.submitTransaction('ProcessProduct','PROD002','PROCESSOR001','A');
        console.log('*** PROD002 processed');

        console.log('\n--> Submit: ShipToRetailer - PROD002');
        await contract.submitTransaction('ShipToRetailer','PROD002','RETAILER001');
        console.log('*** PROD002 shipped');

        console.log('\n--> Query: GetProductHistory - PROD002');
        const history = await contract.evaluateTransaction('GetProductHistory','PROD002');
        const h = JSON.parse(Buffer.from(history).toString());
        console.log('*** PROD002 has', h.length, 'history records');

        console.log('\n--> Error handling: Update non-existent product');
        try {
            await contract.submitTransaction('UpdateProduct','PROD999','100','50');
        } catch(e) {
            console.log('*** Error caught correctly - product does not exist');
        }

        console.log('\n=== All operations completed ===');

    } finally {
        gateway.close();
        client.close();
    }
}

main().catch(console.error);
