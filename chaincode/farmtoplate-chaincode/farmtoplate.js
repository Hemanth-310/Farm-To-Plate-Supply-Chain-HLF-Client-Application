'use strict';

const { Contract } = require('fabric-contract-api');

class FarmToPlate extends Contract {

    async InitLedger(ctx) {
        const products = [
            {
                ID: 'PROD001',
                Name: 'Tomato',
                FarmerID: 'FARMER001',
                FarmLocation: 'Chennai',
                HarvestDate: '2026-04-14',
                Quantity: 100,
                Unit: 'kg',
                PricePerUnit: 25,
                Status: 'HARVESTED',
                CurrentOwner: 'Org1MSP',
                ProcessedBy: '',
                ProcessedDate: '',
                QualityGrade: '',
                RetailerID: '',
                docType: 'product'
            },
            {
                ID: 'PROD002',
                Name: 'Rice',
                FarmerID: 'FARMER002',
                FarmLocation: 'Coimbatore',
                HarvestDate: '2026-04-13',
                Quantity: 500,
                Unit: 'kg',
                PricePerUnit: 40,
                Status: 'HARVESTED',
                CurrentOwner: 'Org1MSP',
                ProcessedBy: '',
                ProcessedDate: '',
                QualityGrade: '',
                RetailerID: '',
                docType: 'product'
            },
            {
                ID: 'PROD003',
                Name: 'Wheat',
                FarmerID: 'FARMER001',
                FarmLocation: 'Chennai',
                HarvestDate: '2026-04-12',
                Quantity: 300,
                Unit: 'kg',
                PricePerUnit: 35,
                Status: 'HARVESTED',
                CurrentOwner: 'Org1MSP',
                ProcessedBy: '',
                ProcessedDate: '',
                QualityGrade: '',
                RetailerID: '',
                docType: 'product'
            }
        ];

        for (const product of products) {
            await ctx.stub.putState(
                product.ID,
                Buffer.from(JSON.stringify(product))
            );
            console.log(`Product ${product.ID} initialized`);
        }
    }

    // CREATE
    async CreateProduct(ctx, id, name, farmerId, farmLocation, 
                        harvestDate, quantity, unit, pricePerUnit) {
        const exists = await this.ProductExists(ctx, id);
        if (exists) {
            throw new Error(`Product ${id} already exists`);
        }

        const product = {
            ID: id,
            Name: name,
            FarmerID: farmerId,
            FarmLocation: farmLocation,
            HarvestDate: harvestDate,
            Quantity: Number(quantity),
            Unit: unit,
            PricePerUnit: Number(pricePerUnit),
            Status: 'HARVESTED',
            CurrentOwner: 'Org1MSP',
            ProcessedBy: '',
            ProcessedDate: '',
            QualityGrade: '',
            RetailerID: '',
            docType: 'product'
        };

        await ctx.stub.putState(
            id, 
            Buffer.from(JSON.stringify(product))
        );
        return JSON.stringify(product);
    }

    // READ
    async ReadProduct(ctx, id) {
        const productJSON = await ctx.stub.getState(id);
        if (!productJSON || productJSON.length === 0) {
            throw new Error(`Product ${id} does not exist`);
        }
        return productJSON.toString();
    }

    // UPDATE
    async UpdateProduct(ctx, id, quantity, pricePerUnit) {
        const exists = await this.ProductExists(ctx, id);
        if (!exists) {
            throw new Error(`Product ${id} does not exist`);
        }
        const productString = await this.ReadProduct(ctx, id);
        const product = JSON.parse(productString);
        product.Quantity = Number(quantity);
        product.PricePerUnit = Number(pricePerUnit);

        await ctx.stub.putState(
            id, 
            Buffer.from(JSON.stringify(product))
        );
        return JSON.stringify(product);
    }

    // DELETE
    async DeleteProduct(ctx, id) {
        const exists = await this.ProductExists(ctx, id);
        if (!exists) {
            throw new Error(`Product ${id} does not exist`);
        }
        await ctx.stub.deleteState(id);
        return `Product ${id} deleted successfully`;
    }

    // PROCESS - Org2 processes the product
    async ProcessProduct(ctx, id, processedBy, qualityGrade) {
        const productString = await this.ReadProduct(ctx, id);
        const product = JSON.parse(productString);

        if (product.Status !== 'HARVESTED') {
            throw new Error(
                `Product ${id} cannot be processed. Current status: ${product.Status}`
            );
        }

        product.Status = 'PROCESSED';
        product.ProcessedBy = processedBy;
        product.ProcessedDate = new Date().toISOString().split('T')[0];
        product.QualityGrade = qualityGrade;
        product.CurrentOwner = 'Org2MSP';

        await ctx.stub.putState(
            id, 
            Buffer.from(JSON.stringify(product))
        );
        return JSON.stringify(product);
    }

    // SHIP - Org2 ships to Org3
    async ShipToRetailer(ctx, id, retailerId) {
        const productString = await this.ReadProduct(ctx, id);
        const product = JSON.parse(productString);

        if (product.Status !== 'PROCESSED') {
            throw new Error(
                `Product ${id} cannot be shipped. Current status: ${product.Status}`
            );
        }

        product.Status = 'SHIPPED';
        product.RetailerID = retailerId;
        product.CurrentOwner = 'Org3MSP';

        await ctx.stub.putState(
            id, 
            Buffer.from(JSON.stringify(product))
        );
        return JSON.stringify(product);
    }

    // RECEIVE - Org3 receives product
    async ReceiveAtRetailer(ctx, id) {
        const productString = await this.ReadProduct(ctx, id);
        const product = JSON.parse(productString);

        if (product.Status !== 'SHIPPED') {
            throw new Error(
                `Product ${id} not shipped yet. Current status: ${product.Status}`
            );
        }

        product.Status = 'RECEIVED';

        await ctx.stub.putState(
            id, 
            Buffer.from(JSON.stringify(product))
        );
        return JSON.stringify(product);
    }

    // SELL - Org3 sells product
    async SellProduct(ctx, id) {
        const productString = await this.ReadProduct(ctx, id);
        const product = JSON.parse(productString);

        if (product.Status !== 'RECEIVED') {
            throw new Error(
                `Product ${id} not received yet. Current status: ${product.Status}`
            );
        }

        product.Status = 'SOLD';

        await ctx.stub.putState(
            id, 
            Buffer.from(JSON.stringify(product))
        );
        return JSON.stringify(product);
    }

    // GET ALL PRODUCTS
    async GetAllProducts(ctx) {
        const allResults = [];
        const iterator = await ctx.stub.getStateByRange('', '');
        let result = await iterator.next();
        while (!result.done) {
            const strValue = Buffer.from(
                result.value.value.toString()
            ).toString('utf8');
            let record;
            try {
                record = JSON.parse(strValue);
            } catch (err) {
                record = strValue;
            }
            allResults.push(record);
            result = await iterator.next();
        }
        return JSON.stringify(allResults);
    }

    // GET PRODUCTS BY FARMER (CouchDB rich query)
    async GetProductsByFarmer(ctx, farmerId) {
        const queryString = JSON.stringify({
            selector: {
                docType: 'product',
                FarmerID: farmerId
            }
        });
        return await this.GetQueryResultForQueryString(ctx, queryString);
    }

    // GET PRODUCTS BY STATUS (CouchDB rich query)
    async GetProductsByStatus(ctx, status) {
        const queryString = JSON.stringify({
            selector: {
                docType: 'product',
                Status: status
            }
        });
        return await this.GetQueryResultForQueryString(ctx, queryString);
    }

    // GET PRODUCT HISTORY
    async GetProductHistory(ctx, id) {
        const historyIterator = await ctx.stub.getHistoryForKey(id);
        const results = [];
        let result = await historyIterator.next();
        while (!result.done) {
            const record = {
                TxId: result.value.txId,
                Timestamp: result.value.timestamp,
                IsDelete: result.value.isDelete,
                Data: result.value.value.toString('utf8')
            };
            results.push(record);
            result = await historyIterator.next();
        }
        await historyIterator.close();
        return JSON.stringify(results);
    }

    // CHECK EXISTS
    async ProductExists(ctx, id) {
        const productJSON = await ctx.stub.getState(id);
        return productJSON && productJSON.length > 0;
    }

    // HELPER for rich queries
    async GetQueryResultForQueryString(ctx, queryString) {
        const iterator = await ctx.stub.getQueryResult(queryString);
        const allResults = [];
        let result = await iterator.next();
        while (!result.done) {
            const strValue = Buffer.from(
                result.value.value.toString()
            ).toString('utf8');
            let record;
            try {
                record = JSON.parse(strValue);
            } catch (err) {
                record = strValue;
            }
            allResults.push(record);
            result = await iterator.next();
        }
        await iterator.close();
        return JSON.stringify(allResults);
    }
}

module.exports = FarmToPlate;
