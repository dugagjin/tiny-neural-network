import { describe, it, expect } from 'vitest';
import Network from './network';

describe('Network', () => {
  it('should create a network with the correct number of layers', () => {
    const network = new Network([2, 3, 1]);
    expect(network['layers']).toHaveLength(2);
  });

  it('should predict outputs for given inputs', () => {
    const network = new Network([2, 3, 1]);
    const input = [0.5, -0.2];
    const output = network.predict(input);

    expect(output).toHaveLength(1);
    expect(typeof output[0]).toBe('number');
  });

  it('should learn from training data', () => {
    const network = new Network([2, 3, 1]);
    const input = [0.5, -0.2];
    const expectation = [1];

    // First prediction
    const initialPrediction = network.predict(input);

    // Train the network
    for (let i = 0; i < 100; i++) {
      const prediction = network.predict(input);
      network.learn(prediction, expectation);
    }

    // New prediction after training
    const finalPrediction = network.predict(input);

    // Check if the prediction has changed after training
    expect(finalPrediction).not.toEqual(initialPrediction);

    // Check if the prediction is closer to the expectation
    const initialError = Math.abs(expectation[0]! - initialPrediction[0]!);
    const finalError = Math.abs(expectation[0]! - finalPrediction[0]!);
    expect(finalError).toBeLessThan(initialError);
  });

  it('should handle networks with multiple hidden layers', () => {
    const network = new Network([2, 4, 3, 2]);
    const input = [0.5, -0.2];
    const output = network.predict(input);

    expect(output).toHaveLength(2);
    output.forEach((value) => {
      expect(typeof value).toBe('number');
    });
  });

  it('should handle networks with different learning rates', () => {
    const network1 = new Network([2, 3, 1], 0.1);
    const network2 = new Network([2, 3, 1], 0.5);

    const input = [0.5, -0.2];
    const expectation = [1];

    // Train both networks
    for (let i = 0; i < 100; i++) {
      const prediction1 = network1.predict(input);
      network1.learn(prediction1, expectation);

      const prediction2 = network2.predict(input);
      network2.learn(prediction2, expectation);
    }

    // Final predictions
    const finalPrediction1 = network1.predict(input);
    const finalPrediction2 = network2.predict(input);

    // Check that the networks with different learning rates produce different results
    expect(finalPrediction1).not.toEqual(finalPrediction2);
  });

  it.each([[[2, 3, 1]], [[4, 8, 3]], [[4, 8, 8, 3]]])(
    'should update weights along the numerical gradient for %j',
    (size) => {
      const learningRate = 0.1;
      const step = 1e-5;
      const network = new Network(size, learningRate);
      const input = Array.from({ length: size[0]! }, (_, i) => (i + 1) / 5);
      const expectation = Array.from({ length: size.at(-1)! }, (_, i) => i % 2);
      const neurons = network['layers'].flatMap((layer) => layer['neurons']);
      const loss = () =>
        network
          .predict(input)
          .reduce((total, n, i) => total + (n - expectation[i]!) ** 2 / 2, 0);

      const expected = neurons.map((neuron) => {
        const weights = neuron['weights'];
        const lossWith = (index: number, delta: number) => {
          neuron['weights'] = weights.map((w, i) =>
            i === index ? w + delta : w,
          );
          return loss();
        };
        const updated = weights.map((weight, i) => {
          const above = lossWith(i, step);
          const below = lossWith(i, -step);
          return weight - (learningRate * (above - below)) / (2 * step);
        });
        neuron['weights'] = weights;
        return updated;
      });

      network.train(input, expectation);

      neurons.forEach((neuron, i) =>
        neuron['weights'].forEach((weight, j) =>
          expect(weight).toBeCloseTo(expected[i]![j]!, 8),
        ),
      );
    },
  );

  it('should train on the given input whatever was predicted before', () => {
    const network = new Network([2, 3, 1]);
    const reference = new Network([2, 3, 1]);
    network['layers'].forEach((layer, i) =>
      layer['neurons'].forEach((neuron, j) => {
        neuron['weights'] = [
          ...reference['layers'][i]!['neurons'][j]!['weights'],
        ];
      }),
    );

    network.predict([1, 1]);
    const prediction = network.train([0, 1], [1]);

    expect(prediction).toEqual(reference.predict([0, 1]));
    reference.learn(prediction, [1]);
    expect(network.predict([1, 0])).toEqual(reference.predict([1, 0]));
  });

  it('should reject invalid values without changing the weights', () => {
    const network = new Network([2, 3, 2]);
    const before = network.predict([0, 1]);
    const missing = undefined as unknown as number;

    expect(() => network.predict([NaN, 1])).toThrow('Input must only have');
    expect(() => network.predict([missing, 1])).toThrow('Input must only have');
    expect(() => network.predict(new Array(2))).toThrow('Input must only have');
    expect(() => network.predict([1])).toThrow('Input must have 2 values');
    expect(() => network.train([0, 1], [1, Infinity])).toThrow(
      'Expectation must only have',
    );
    expect(() => network.train([0, 1], [1])).toThrow(
      'Expectation must have 2 values',
    );
    expect(() => network.learn([0.5], [1])).toThrow(
      'Prediction must have 2 values',
    );
    expect(() => network.learn([NaN, 1], [1, 1])).toThrow(
      'Prediction must only have',
    );

    expect(network.predict([0, 1])).toEqual(before);
  });

  it('should scale inputs from the input range', () => {
    const network = new Network([2, 3, 1], 0.1, [-1000, 1000]);
    const reference = new Network([2, 3, 1]);
    network['layers'].forEach((layer, i) =>
      layer['neurons'].forEach((neuron, j) => {
        neuron['weights'] = [
          ...reference['layers'][i]!['neurons'][j]!['weights'],
        ];
      }),
    );

    network.train([-1000, 500], [1]);
    reference.train([0, 0.75], [1]);

    expect(network.predict([0, 1000])).toEqual(reference.predict([0.5, 1]));
  });

  it('should keep updating the first layer with large inputs', () => {
    const network = new Network([2, 3, 1], 0.1, [0, 1000]);
    const weights = () =>
      network['layers'][0]!['neurons'].map((neuron) => neuron['weights']);
    const before = weights();

    network.train([1000, 1000], [1]);

    weights().forEach((after, i) => expect(after).not.toEqual(before[i]));
  });

  it('should reject training inputs outside the input range', () => {
    const network = new Network([2, 3, 1]);
    const before = network.predict([0, 1]);

    expect(() => network.train([0, 255], [1])).toThrow(
      'Input must be between 0 and 1',
    );
    expect(() => network.train([-0.1, 1], [1])).toThrow(
      'Input must be between 0 and 1',
    );
    expect(network.predict([0, 1])).toEqual(before);
    expect(() => network.predict([0, 255])).not.toThrow();
  });

  it('should reject an invalid input range', () => {
    expect(() => new Network([2, 1], 0.1, [1, 0])).toThrow('Input range');
    expect(() => new Network([2, 1], 0.1, [1, 1])).toThrow('Input range');
    expect(() => new Network([2, 1], 0.1, [0, NaN])).toThrow('Input range');
  });
});
