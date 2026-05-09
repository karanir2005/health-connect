const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { check, validationResult } = require('express-validator');
const auth = require('../middleware/auth');
const mongoose = require('mongoose');
const { isTimeSlotPassed } = require('../utils/dateUtils');

// Mock database for development when MongoDB is not available
const mockUsers = [];
let mockUserIdCounter = 1;

// Helper function to check if MongoDB is connected
const isMongoConnected = () => {
  return mongoose.connection.readyState === 1;
};

// Register route
router.post('/register', [
  check('email', 'Please include a valid email').isEmail(),
  check('password', 'Password must be 6 or more characters').isLength({ min: 6 }),
  check('name', 'Name is required').not().isEmpty(),
  check('role', 'Role must be either patient or doctor').isIn(['patient', 'doctor'])
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ message: errors.array()[0].msg });
  }

  try {
    const { email, password, name, role } = req.body;
    
    let user = null;
    
    // Use mock database if MongoDB is not connected
    if (!isMongoConnected()) {
      user = mockUsers.find(u => u.email === email);
      if (user) {
        return res.status(400).json({ message: 'User already exists' });
      }
      
      const hashedPassword = await bcrypt.hash(password, 10);
      user = {
        id: mockUserIdCounter++,
        email,
        password: hashedPassword,
        name,
        role
      };
      mockUsers.push(user);
    } else {
      // Use MongoDB if connected
      user = await User.findOne({ email });
      if (user) {
        return res.status(400).json({ message: 'User already exists' });
      }

      user = new User({
        email,
        password,
        name,
        role
      });

      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(password, salt);
      await user.save();
    }

    const payload = {
      user: {
        id: user.id || user._id,
        role: user.role
      }
    };

    jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '24h' }, (err, token) => {
      if (err) throw err;
      const userData = {
        id: user.id || user._id,
        name: user.name,
        email: user.email,
        role: user.role
      };
      res.json({ token, user: userData });
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Server error during registration' });
  }
});

// Login route
router.post('/login', [
  check('email', 'Please include a valid email').isEmail(),
  check('password', 'Password is required').exists()
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  try {
    const { email, password } = req.body;
    let user = null;

    if (!isMongoConnected()) {
      user = mockUsers.find(u => u.email === email);
    } else {
      user = await User.findOne({ email });
    }

    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const payload = {
      user: {
        id: user.id || user._id,
        role: user.role
      }
    };

    jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '24h' }, (err, token) => {
      if (err) throw err;
      const userData = {
        id: user.id || user._id,
        name: user.name,
        email: user.email,
        role: user.role
      };
      res.json({ token, user: userData });
    });
  } catch (error) {
    console.error(error.message);
    res.status(500).send('Server error');
  }
});

// Get authenticated user
router.get('/me', auth, async (req, res) => {
  try {
    let user = null;

    if (!isMongoConnected()) {
      user = mockUsers.find(u => u.id === req.user.id || u._id === req.user.id);
      if (user) {
        // Return user without password
        const { password, ...userWithoutPassword } = user;
        return res.json(userWithoutPassword);
      }
    } else {
      user = await User.findById(req.user.id).select('-password');
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }
      res.json(user);
    }

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
  } catch (error) {
    console.error(error.message);
    res.status(500).send('Server error');
  }
});

// Get all doctors
router.get('/doctors', auth, async (req, res) => {
  try {
    const doctors = await User.find({ role: 'doctor' })
      .select('-password -availability')
      .lean();

    res.json(doctors);
  } catch (error) {
    console.error('Error fetching doctors:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get specific doctor
router.get('/doctors/:id', auth, async (req, res) => {
  try {
    const doctor = await User.findById(req.params.id)
      .select('-password -availability')
      .lean();

    if (!doctor || doctor.role !== 'doctor') {
      return res.status(404).json({ message: 'Doctor not found' });
    }

    res.json(doctor);
  } catch (error) {
    console.error('Error fetching doctor:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Add availability
router.post('/availability', auth, async (req, res) => {
  try {
    const { date, startTime, endTime, doctorId } = req.body;

    // Validate user is a doctor
    const doctor = await User.findById(doctorId);
    if (!doctor || doctor.role !== 'doctor') {
      return res.status(400).json({ message: 'Invalid doctor ID' });
    }

    // Create new availability slot
    const newSlot = {
      date,
      startTime,
      endTime,
      isBooked: false,
      status: 'available'
    };

    // Add to availability array
    if (!doctor.availability) {
      doctor.availability = [];
    }
    doctor.availability.push(newSlot);
    await doctor.save();

    // Return filtered available slots
    const availableSlots = doctor.availability
      .filter(slot => !isTimeSlotPassed(slot.date, slot.endTime) && !slot.isBooked)
      .sort((a, b) => {
        const dateA = new Date(a.date + 'T' + a.startTime);
        const dateB = new Date(b.date + 'T' + b.startTime);
        return dateA - dateB;
      });

    res.json(availableSlots);
  } catch (error) {
    console.error('Error adding availability:', error);
    res.status(500).json({ message: error.message });
  }
});

// Get doctor's availability
router.get('/availability/:doctorId', auth, async (req, res) => {
  try {
    const doctor = await User.findById(req.params.doctorId);
    
    if (!doctor || doctor.role !== 'doctor') {
      return res.status(404).json({ message: 'Doctor not found' });
    }

    // Filter out past dates and booked slots
    const currentDate = new Date();
    currentDate.setHours(0, 0, 0, 0);

    const availableSlots = doctor.availability.filter(slot => {
      const slotDate = new Date(slot.date);
      return slotDate >= currentDate && !slot.isBooked;
    });

    // Sort slots by date and time
    availableSlots.sort((a, b) => {
      const dateCompare = new Date(a.date) - new Date(b.date);
      if (dateCompare === 0) {
        return a.startTime.localeCompare(b.startTime);
      }
      return dateCompare;
    });

    res.json(availableSlots);
  } catch (error) {
    console.error('Error fetching doctor availability:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Delete availability
router.delete('/availability/:availabilityId', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (user.role !== 'doctor') {
      return res.status(403).json({ message: 'Only doctors can delete availability' });
    }

    user.availability = user.availability.filter(
      a => a._id.toString() !== req.params.availabilityId
    );

    await user.save();
    res.json(user.availability);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router; 