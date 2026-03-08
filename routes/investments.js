const express = require('express');
const Investment = require('../models/Investment');
const Property = require('../models/Property');
const { auth } = require('../middleware/auth');
const { calculateInvestmentAmount } = require('../utils/calculations');

const router = express.Router();

/**
 * POST /api/investments/invest
 * Purchase shares in a property
 */
router.post('/invest', auth, async (req, res, next) => {
  // try {
  //   const { propertyId, shares } = req.body;

  //   if (!propertyId || !shares || shares < 1) {
  //     return res.status(400).json({ error: 'Valid propertyId and shares (>= 1) are required' });
  //   }

  //   // Fetch the property
  //   const property = await Property.findById(propertyId);
  //   if (!property) {
  //     return res.status(404).json({ error: 'Property not found' });
  //   }

  //   if (property.status !== 'active') {
  //     return res.status(400).json({ error: 'Property is not available for investment' });
  //   }

  //   // Check share availability
  //   if (shares > property.availableShares) {
  //     return res.status(400).json({
  //       error: `Not enough shares available. Available: ${property.availableShares}`
  //     });
  //   }

  //   const investedAmount = calculateInvestmentAmount(shares, property.pricePerShare);

  //   // Create the investment record
  //   const investment = await Investment.create({
  //     userId: req.userId,
  //     propertyId: property._id,
  //     shares,
  //     investedAmount,
  //     status: 'active'
  //   });

  //   // Update available shares
  //   property.availableShares -= shares;
  //   await property.save();

  //   // Check if property is fully funded
  //   if (property.availableShares === 0) {
  //     property.status = 'funded';
  //     await property.save();
  //   }

  //   res.status(201).json({
  //     message: 'Investment successful',
  //     investment,
  //     remainingShares: property.availableShares
  //   });
  // } catch (err) {
  //   next(err);
  // }

  const session = await mongoose.startSession();
  session.startTransaction();

  try {

    const property = await Property.findOne({
      _id: propertyId,
      status: 'active',
      availableShares: { $gte: shares }
    }).session(session);

    if (!property) {
      throw new Error("Property unavailable or insufficient shares");
    }

    const investedAmount = calculateInvestmentAmount(shares, property.pricePerShare);

    const investment = await Investment.create([{
      userId: req.userId,
      propertyId: property._id,
      shares,
      investedAmount,
      status: 'active'
    }], { session });

    property.availableShares -= shares;

    if (property.availableShares === 0) {
      property.status = "funded";
    }

    await property.save({ session });

    await session.commitTransaction();

    res.status(201).json({
      message: "Investment successful",
      investment: investment[0],
      remainingShares: property.availableShares
    });

  } catch (err) {

    await session.abortTransaction();
    next(err);

  } finally {

    session.endSession();

  }
});

/**
 * GET /api/investments
 * List all investments for the authenticated user
 */
router.get('/', auth, async (req, res, next) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;

    const filter = { userId: req.userId };
    if (status) filter.status = status;

    const investments = await Investment.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    const total = await Investment.countDocuments(filter);

    res.json({
      investments,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/investments/portfolio
 * Get portfolio summary with property details for the authenticated user
 */
router.get('/portfolio', auth, async (req, res, next) => {
  try {
    const investments = await Investment.find({
      userId: req.userId,
      status: 'active'
    });

    // Build portfolio with property details
    const portfolio = [];
    for (const investment of investments) {
      const property = await Property.findById(investment.propertyId);
      portfolio.push({
        investmentId: investment._id,
        property: {
          id: property._id,
          name: property.name,
          location: property.location,
          pricePerShare: property.pricePerShare,
          status: property.status
        },
        shares: investment.shares,
        investedAmount: investment.investedAmount,
        currentValue: investment.shares * property.pricePerShare,
        investedAt: investment.createdAt
      });
    }

    const totalInvested = portfolio.reduce((sum, p) => sum + p.investedAmount, 0);
    const totalCurrentValue = portfolio.reduce((sum, p) => sum + p.currentValue, 0);

    res.json({
      portfolio,
      summary: {
        totalInvestments: portfolio.length,
        totalInvested: Math.round(totalInvested * 100) / 100,
        totalCurrentValue: Math.round(totalCurrentValue * 100) / 100
      }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/investments/:id/cancel
 * Cancel an investment
 */
router.post('/:id/cancel', auth, async (req, res, next) => {
  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    const investment = await Investment.findOne({
      _id: req.params.id,
      userId: req.userId
    }).session(session);

    if (!investment) {
      await session.abortTransaction();
      return res.status(404).json({ error: 'Investment not found' });
    }

    if (investment.status !== 'active') {
      await session.abortTransaction();
      return res.status(400).json({ error: 'Only active investments can be cancelled' });
    }

    // Cancel investment
    investment.status = 'cancelled';
    await investment.save({ session });

    // Return shares to property
    const property = await Property.findById(investment.propertyId).session(session);

    if (!property) {
      await session.abortTransaction();
      return res.status(404).json({ error: 'Property not found' });
    }

    property.availableShares += investment.shares;

    if (property.status === 'funded') {
      property.status = 'active';
    }

    await property.save({ session });

    await session.commitTransaction();

    res.json({
      message: 'Investment cancelled successfully',
      investment
    });

  } catch (err) {

    await session.abortTransaction();
    next(err);

  } finally {

    session.endSession();

  }
});

module.exports = router;
