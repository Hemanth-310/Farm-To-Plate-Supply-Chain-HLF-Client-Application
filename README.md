# Farm To Plate Supply Chain Network
Built on Hyperledger Fabric 2.5 with CouchDB | 3 Organization Network | REST API

## Project Overview

This project implements a decentralized Food Supply Chain smart contract on Hyperledger Fabric 2.5. It tracks food products from Farmer to Processor to Retailer on a blockchain network with full transparency. CouchDB is used as the world state database enabling rich queries on product data. The system prevents invalid state transitions, tracks complete product history, supports 3 organization network with Org3 added to a running network, and exposes a REST API with browser UI for easy interaction.

## Network Architecture
Organizations:

Org1 — Farmer       (port 7051)

Org2 — Processor    (port 9051)

Org3 — Retailer     (port 11051)

Channel:     farmtoplatechannel

World State: CouchDB

Consensus:   Raft

CA:          Enabled for all orgs


## Folder Structure

```
farmtoplate-network/
├── chaincode/
│   └── farmtoplate-chaincode/
│       ├── index.js
│       ├── farmtoplate.js
│       └── package.json
├── client/
│   ├── server.js
│   ├── app.js
│   ├── public/
│   │   └── index.html
│   └── package.json
└── postman/
    └── farmtoplate-collection.json
```

## Smart Contract Functions

| Function | Type | Description |
|----------|------|-------------|
| `InitLedger` | Write | Seed initial products on ledger |
| `CreateProduct` | Write | Farmer creates new product |
| `ReadProduct` | Read | Get product by ID |
| `UpdateProduct` | Write | Update quantity and price |
| `DeleteProduct` | Write | Remove product from ledger |
| `ProcessProduct` | Write | Processor adds quality grade |
| `ShipToRetailer` | Write | Ship product to Org3 Retailer |
| `ReceiveAtRetailer` | Write | Retailer confirms receipt |
| `SellProduct` | Write | Mark product as sold |
| `GetAllProducts` | Read | Get all products on ledger |
| `GetProductsByFarmer` | Read | CouchDB rich query by farmer ID |
| `GetProductsByStatus` | Read | CouchDB rich query by status |
| `GetProductHistory` | Read | Full blockchain history of product |

## Tech Stack

- Hyperledger Fabric 2.5
- CouchDB as world state database
- JavaScript and Node.js
- REST API
- Postman collection for API testing

## Steps

### 1. Start the network with CouchDB

```bash
cd fabric-samples/test-network
./network.sh up createChannel -ca -c farmtoplatechannel -s couchdb
```

### 2. Deploy the chaincode

```bash
./network.sh deployCC \
  -ccn farmtoplatecc \
  -ccp /home/hemanth/farmtoplate-network/chaincode/farmtoplate-chaincode \
  -ccl javascript \
  -ccv 1.0 \
  -c farmtoplatechannel
```

### 3. Add Org3 (Retailer) to running network

```bash
cd addOrg3
./addOrg3.sh up -c farmtoplatechannel -ca -s couchdb
```

### 4. Set environment variables

```bash
export PATH=${PWD}/../bin:$PATH
export FABRIC_CFG_PATH=${PWD}/../config/
export CORE_PEER_TLS_ENABLED=true
export CORE_PEER_LOCALMSPID="Org1MSP"
export CORE_PEER_TLS_ROOTCERT_FILE=${PWD}/organizations/peerOrganizations/org1.example.com/peers/peer0.org1.example.com/tls/ca.crt
export CORE_PEER_MSPCONFIGPATH=${PWD}/organizations/peerOrganizations/org1.example.com/users/Admin@org1.example.com/msp
export CORE_PEER_ADDRESS=localhost:7051
```

### 5. Set short variable

```bash
export PEER_FLAGS="-o localhost:7050 --ordererTLSHostnameOverride orderer.example.com --tls --cafile ${PWD}/organizations/ordererOrganizations/example.com/tlsca/tlsca.example.com-cert.pem -C farmtoplatechannel -n farmtoplatecc --peerAddresses localhost:7051 --tlsRootCertFiles ${PWD}/organizations/peerOrganizations/org1.example.com/tlsca/tlsca.org1.example.com-cert.pem --peerAddresses localhost:9051 --tlsRootCertFiles ${PWD}/organizations/peerOrganizations/org2.example.com/tlsca/tlsca.org2.example.com-cert.pem"
```

### 6. Init ledger

```bash
peer chaincode invoke $PEER_FLAGS -c '{"function":"InitLedger","Args":[]}'
```

### 7. Start REST API server

```bash
cd farmtoplate-network/client
npm install
node server.js
```

### 8. Open browser UI
http://localhost:3000/products (end points)

## Demo Commands

### Create product (Farmer)

```bash
peer chaincode invoke $PEER_FLAGS -c '{"function":"CreateProduct","Args":["PROD010","Banana","FARMER001","Chennai","2026-04-15","100","kg","25"]}'
```

### Process product (Processor)

```bash
peer chaincode invoke $PEER_FLAGS -c '{"function":"ProcessProduct","Args":["PROD010","PROCESSOR001","A"]}'
```

### Ship to retailer

```bash
peer chaincode invoke $PEER_FLAGS -c '{"function":"ShipToRetailer","Args":["PROD010","RETAILER001"]}'
```

### Try invalid transition — blocked by smart contract

```bash
peer chaincode invoke $PEER_FLAGS -c '{"function":"ProcessProduct","Args":["PROD010","PROCESSOR001","A"]}'
```

Expected error:
Product PROD010 cannot be processed. Current status: SHIPPED

### Get all products

```bash
peer chaincode query -C farmtoplatechannel -n farmtoplatecc -c '{"Args":["GetAllProducts"]}'
```

### Get product history

```bash
peer chaincode query -C farmtoplatechannel -n farmtoplatecc -c '{"Args":["GetProductHistory","PROD010"]}'
```

### Get products by farmer (CouchDB rich query)

```bash
peer chaincode query -C farmtoplatechannel -n farmtoplatecc -c '{"Args":["GetProductsByFarmer","FARMER001"]}'
```

### Get products by status (CouchDB rich query)

```bash
peer chaincode query -C farmtoplatechannel -n farmtoplatecc -c '{"Args":["GetProductsByStatus","HARVESTED"]}'
```

## REST API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/products` | Get all products |
| GET | `/products/:id` | Get product by ID |
| POST | `/products` | Create new product |
| PUT | `/products/:id/process` | Process product |
| PUT | `/products/:id/ship` | Ship to retailer |
| PUT | `/products/:id/receive` | Receive at retailer |
| PUT | `/products/:id/sell` | Sell product |
| GET | `/products/:id/history` | Get product history |
| GET | `/products/farmer/:farmerId` | Get by farmer |
| GET | `/products/status/:status` | Get by status |

## Postman Collection

Import `postman/farmtoplate-collection.json` into Postman for ready-made API requests covering all endpoints.

## CouchDB World State

| Organization | URL | Port |
|-------------|-----|------|
| Org1 | http://localhost:5984/_utils/ | 5984 |
| Org2 | http://localhost:7984/_utils/ | 7984 |

Login: `admin` / `adminpw`
Database: `farmtoplatechannel_farmtoplatecc`

## Outputs

### GetAllProducts

```json
[
  {
    "ID": "PROD001",
    "Name": "Tomato",
    "FarmerID": "FARMER001",
    "FarmLocation": "Chennai",
    "Quantity": 100,
    "Status": "HARVESTED",
    "CurrentOwner": "Org1MSP"
  },
  {
    "ID": "PROD002",
    "Name": "Rice",
    "FarmerID": "FARMER002",
    "FarmLocation": "Coimbatore",
    "Quantity": 500,
    "Status": "SHIPPED",
    "CurrentOwner": "Org3MSP",
    "ProcessedBy": "PROCESSOR001",
    "QualityGrade": "A",
    "RetailerID": "RETAILER001"
  }
]
```

### GetProductHistory

```json
[
  {
    "TxId": "5925bc9aa844e307...",
    "Timestamp": "2026-04-15T08:31:05Z",
    "Data": "{\"Status\":\"HARVESTED\",\"CurrentOwner\":\"Org1MSP\"}"
  },
  {
    "TxId": "8e6fbd6f6144b877...",
    "Timestamp": "2026-04-15T08:45:12Z",
    "Data": "{\"Status\":\"PROCESSED\",\"CurrentOwner\":\"Org2MSP\",\"QualityGrade\":\"A\"}"
  },
  {
    "TxId": "f9376c5a819dd623...",
    "Timestamp": "2026-04-15T08:52:33Z",
    "Data": "{\"Status\":\"SHIPPED\",\"CurrentOwner\":\"Org3MSP\",\"RetailerID\":\"RETAILER001\"}"
  }
]
```

