const express = require('express');
const Investment = require('../models/Investment');
const { auth, adminOnly } = require('../middleware/auth');
const mongoose = require('mongoose');

const router = express.Router();

router.post('/calculate', auth, adminOnly, async (req, res, next) => {
  try {

    const { propertyId, totalDistributionAmount } = req.body;

    if (!propertyId || !totalDistributionAmount) {
      return res.status(400).json({
        error: 'propertyId and totalDistributionAmount are required'
      });
    }

    if (totalDistributionAmount <= 0) {
      return res.status(400).json({
        error: 'totalDistributionAmount must be greater than 0'
      });
    }

    // Find all active investments for the property
    const investments = await Investment.find({
      propertyId,
      status: 'active'
    });

    if (!investments.length) {
      return res.status(404).json({
        error: 'No active investments found for this property'
      });
    }

    // Calculate total shares
    const totalShares = investments.reduce((sum, inv) => {
      return sum + inv.shares;
    }, 0);

    if (totalShares === 0) {
      return res.status(400).json({
        error: 'Total shares cannot be zero'
      });
    }

    // Calculate distribution
    const breakdown = investments.map(inv => {
      const percentage = (inv.shares / totalShares) * 100;
      const payout = (inv.shares / totalShares) * totalDistributionAmount;

      return {
        userId: inv.userId,
        shares: inv.shares,
        percentage: Math.round(percentage * 100) / 100,
        payoutAmount: Math.round(payout * 100) / 100
      };
    });

    res.json({
      propertyId,
      totalShares,
      totalDistributionAmount,
      investors: breakdown
    });

  } catch (err) {
    next(err);
  }
});

module.exports = router;